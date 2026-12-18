package fr.ece.simulation.scenario.services;

import fr.ece.simulation.engine.ContenuScenario;
import fr.ece.simulation.scenario.dtos.request.CreerScenarioRequest;
import fr.ece.simulation.scenario.dtos.request.ImportPmsRequest;
import fr.ece.simulation.scenario.dtos.request.ModifierScenarioRequest;
import fr.ece.simulation.scenario.dtos.response.ImportPmsResponse;
import fr.ece.simulation.scenario.dtos.response.ScenarioResponse;
import fr.ece.simulation.scenario.entities.Scenario;
import fr.ece.simulation.scenario.entities.ScenarioSource;
import fr.ece.simulation.scenario.entities.ScenarioStatus;
import fr.ece.simulation.scenario.entities.ScenarioVersion;
import fr.ece.simulation.scenario.mapper.ScenarioMapper;
import fr.ece.simulation.scenario.repository.ScenarioRepository;
import fr.ece.simulation.scenario.repository.ScenarioVersionRepository;
import fr.ece.simulation.security.services.UtilisateurCourant;
import fr.ece.simulation.shared.exceptions.ConflitException;
import fr.ece.simulation.shared.exceptions.DonneesInvalidesException;
import fr.ece.simulation.shared.exceptions.RessourceIntrouvableException;
import fr.ece.simulation.shared.jdbc.Json;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import org.springframework.dao.DataAccessException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Cycle de vie d'un scénario : brouillon, publication, archivage. Une version publiée ne change
 * jamais : modifier son contenu crée une nouvelle version (CLAUDE.md §7).
 */
@Service
public class ScenarioService {

  private final ScenarioRepository scenarios;
  private final ScenarioVersionRepository versions;
  private final ScenarioMapper mapper;
  private final ValidateurScenario validateur;
  private final UtilisateurCourant utilisateur;
  private final SourceProjet sourceProjet;
  private final ConversionPms conversion;

  public ScenarioService(
      ScenarioRepository scenarios,
      ScenarioVersionRepository versions,
      ScenarioMapper mapper,
      ValidateurScenario validateur,
      UtilisateurCourant utilisateur,
      SourceProjet sourceProjet,
      ConversionPms conversion) {
    this.scenarios = scenarios;
    this.versions = versions;
    this.mapper = mapper;
    this.validateur = validateur;
    this.utilisateur = utilisateur;
    this.sourceProjet = sourceProjet;
    this.conversion = conversion;
  }

  @Transactional
  public ScenarioResponse creer(CreerScenarioRequest requete) {
    if (requete == null || requete.title() == null || requete.title().isBlank()) {
      throw new DonneesInvalidesException(List.of("le titre est obligatoire"));
    }
    return enregistrerNouveau(requete.title(), requete.content(), ScenarioSource.MANUAL);
  }

  /** Import d'un fichier JSON de scénario : le titre vient des métadonnées. */
  @Transactional
  public ScenarioResponse importer(ContenuScenario contenu) {
    valider(contenu);
    String titre = contenu.metadonnees().titre();
    if (titre == null || titre.isBlank()) {
      throw new DonneesInvalidesException(List.of("metadonnees.titre est obligatoire"));
    }
    return enregistrerNouveau(titre, contenu, ScenarioSource.JSON);
  }

  /** Projets disponibles dans le PMS (JWT de l'utilisateur transmis tel quel). */
  public List<ProjetPms.Resume> projetsPms() {
    return sourceProjet.projets(utilisateur.utilisateur().jeton());
  }

  /**
   * Import PMS : brouillon dont les valeurs par défaut restent à valider ({@code
   * defaults_validated} faux) et rapport d'import. Instantané figé du projet.
   */
  @Transactional
  public ImportPmsResponse importerPms(ImportPmsRequest requete) {
    if (requete == null || requete.projectId() == null || requete.projectId().isBlank()) {
      throw new DonneesInvalidesException(List.of("projectId est obligatoire"));
    }
    ProjetPms projet =
        sourceProjet
            .projet(requete.projectId(), utilisateur.utilisateur().jeton())
            .orElseThrow(() -> new RessourceIntrouvableException("projet PMS introuvable"));
    ConversionPms.Resultat resultat = conversion.convertir(projet);
    ScenarioResponse scenario =
        enregistrerNouveau(
            projet.nom(), resultat.contenu(), ScenarioSource.PMS, projet.id(), false);
    return new ImportPmsResponse(scenario, resultat.rapport());
  }

  @Transactional(readOnly = true)
  public List<ScenarioResponse> lister() {
    return scenarios.findByOrganizationIdOrderByCreatedAt(utilisateur.organisationId()).stream()
        .map(s -> mapper.versReponse(s, derniereVersion(s.id())))
        .toList();
  }

  @Transactional(readOnly = true)
  public ScenarioResponse lire(UUID id) {
    Scenario scenario = trouver(id);
    return mapper.versReponse(scenario, derniereVersion(id));
  }

  @Transactional
  public ScenarioResponse modifier(UUID id, ModifierScenarioRequest requete) {
    Scenario scenario = trouver(id);
    if (scenario.status() == ScenarioStatus.ARCHIVE) {
      throw new ConflitException("un scénario archivé ne peut plus être modifié");
    }
    if (requete.title() != null) {
      if (requete.title().isBlank()) {
        throw new DonneesInvalidesException(List.of("le titre ne peut pas être vide"));
      }
      scenario = scenarios.save(avecTitre(scenario, requete.title()));
    }
    ScenarioVersion version = derniereVersion(id);
    if (requete.content() != null) {
      valider(requete.content());
      Json json = mapper.versJson(requete.content());
      version =
          version.publishedAt() == null
              ? versions.save(
                  new ScenarioVersion(
                      version.id(),
                      id,
                      version.versionNumber(),
                      json,
                      mapper.empreinte(json),
                      version.defaultsValidated(),
                      null,
                      version.createdAt()))
              : versions.save(nouvelleVersion(id, version.versionNumber() + 1, json));
    }
    if (Boolean.TRUE.equals(requete.defaultsValidated()) && !version.defaultsValidated()) {
      version =
          versions.save(
              new ScenarioVersion(
                  version.id(),
                  id,
                  version.versionNumber(),
                  version.content(),
                  version.contentHash(),
                  true,
                  version.publishedAt(),
                  version.createdAt()));
    }
    return mapper.versReponse(scenario, version);
  }

  /** Publie la dernière version, si elle est encore un brouillon. */
  @Transactional
  public ScenarioResponse publier(UUID id) {
    Scenario scenario = trouver(id);
    if (scenario.status() == ScenarioStatus.ARCHIVE) {
      throw new ConflitException("un scénario archivé ne peut pas être publié");
    }
    ScenarioVersion version = derniereVersion(id);
    if (version.publishedAt() != null) {
      throw new ConflitException("la dernière version est déjà publiée");
    }
    if (!version.defaultsValidated()) {
      throw new ConflitException("les valeurs par défaut doivent être validées avant publication");
    }
    valider(mapper.versContenu(version.content()));
    ScenarioVersion publiee =
        versions.save(
            new ScenarioVersion(
                version.id(),
                id,
                version.versionNumber(),
                version.content(),
                version.contentHash(),
                true,
                Instant.now(),
                version.createdAt()));
    Scenario publie = scenarios.save(avecStatut(scenario, ScenarioStatus.PUBLIE));
    return mapper.versReponse(publie, publiee);
  }

  @Transactional
  public ScenarioResponse archiver(UUID id) {
    Scenario scenario = trouver(id);
    if (scenario.status() != ScenarioStatus.ARCHIVE) {
      scenario = scenarios.save(avecStatut(scenario, ScenarioStatus.ARCHIVE));
    }
    return mapper.versReponse(scenario, derniereVersion(id));
  }

  /**
   * Supprime définitivement un scénario et ses versions. Refusé (409) dès qu'une simulation s'y
   * rattache : la base l'interdit, l'enseignant doit alors l'archiver.
   */
  @Transactional
  public void supprimer(UUID id) {
    Scenario scenario = trouver(id);
    try {
      versions.deleteAll(versions.findByScenarioId(id));
      scenarios.delete(scenario);
    } catch (DataAccessException e) {
      throw new ConflitException(
          "des simulations utilisent ce scénario : archive-le au lieu de le supprimer");
    }
  }

  /** Version utilisable pour démarrer une simulation. */
  public record VersionPubliee(UUID versionId, ContenuScenario contenu) {}

  /** Dernière version publiée d'un scénario publié de la classe ; 409 sinon. */
  @Transactional(readOnly = true)
  public VersionPubliee versionPubliee(UUID scenarioId) {
    Scenario scenario = trouver(scenarioId);
    if (scenario.status() != ScenarioStatus.PUBLIE) {
      throw new ConflitException("le scénario n'est pas publié");
    }
    ScenarioVersion version =
        versions
            .findFirstByScenarioIdAndPublishedAtIsNotNullOrderByVersionNumberDesc(scenarioId)
            .orElseThrow(() -> new ConflitException("aucune version publiée"));
    return new VersionPubliee(version.id(), mapper.versContenu(version.content()));
  }

  /** Contenu d'une version donnée (versions immuables une fois publiées). */
  @Transactional(readOnly = true)
  public ContenuScenario contenuDeVersion(UUID versionId) {
    return versions
        .findById(versionId)
        .map(v -> mapper.versContenu(v.content()))
        .orElseThrow(() -> new IllegalStateException("version inconnue : " + versionId));
  }

  /** Scénario auquel appartient une version. */
  @Transactional(readOnly = true)
  public UUID scenarioDeVersion(UUID versionId) {
    return versions
        .findById(versionId)
        .map(ScenarioVersion::scenarioId)
        .orElseThrow(() -> new IllegalStateException("version inconnue : " + versionId));
  }

  // --- Interne -------------------------------------------------------------------------------

  private ScenarioResponse enregistrerNouveau(
      String titre, ContenuScenario contenu, ScenarioSource source) {
    return enregistrerNouveau(titre, contenu, source, null, true);
  }

  private ScenarioResponse enregistrerNouveau(
      String titre,
      ContenuScenario contenu,
      ScenarioSource source,
      String projetSource,
      boolean defautsValides) {
    valider(contenu);
    Scenario scenario =
        scenarios.save(
            new Scenario(
                null,
                utilisateur.organisationId(),
                utilisateur.id(),
                titre,
                ScenarioStatus.BROUILLON,
                source,
                projetSource,
                null));
    Json json = mapper.versJson(contenu);
    ScenarioVersion version =
        versions.save(
            new ScenarioVersion(
                null, scenario.id(), 1, json, mapper.empreinte(json), defautsValides, null, null));
    return mapper.versReponse(scenarios.findById(scenario.id()).orElseThrow(), version);
  }

  private ScenarioVersion nouvelleVersion(UUID scenarioId, int numero, Json json) {
    return new ScenarioVersion(
        null, scenarioId, numero, json, mapper.empreinte(json), true, null, null);
  }

  private void valider(ContenuScenario contenu) {
    List<String> erreurs = validateur.verifier(contenu);
    if (!erreurs.isEmpty()) {
      throw new DonneesInvalidesException(erreurs);
    }
  }

  /** Un scénario d'une autre classe est invisible : 404. */
  private Scenario trouver(UUID id) {
    return scenarios
        .findById(id)
        .filter(s -> s.organizationId().equals(utilisateur.organisationId()))
        .orElseThrow(() -> new RessourceIntrouvableException("scénario introuvable : " + id));
  }

  private ScenarioVersion derniereVersion(UUID scenarioId) {
    return versions
        .findFirstByScenarioIdOrderByVersionNumberDesc(scenarioId)
        .orElseThrow(() -> new IllegalStateException("scénario sans version : " + scenarioId));
  }

  private static Scenario avecStatut(Scenario s, ScenarioStatus statut) {
    return new Scenario(
        s.id(),
        s.organizationId(),
        s.ownerId(),
        s.title(),
        statut,
        s.source(),
        s.sourceProjectId(),
        s.createdAt());
  }

  private static Scenario avecTitre(Scenario s, String titre) {
    return new Scenario(
        s.id(),
        s.organizationId(),
        s.ownerId(),
        titre,
        s.status(),
        s.source(),
        s.sourceProjectId(),
        s.createdAt());
  }
}
