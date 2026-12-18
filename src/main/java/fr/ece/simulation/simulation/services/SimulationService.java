package fr.ece.simulation.simulation.services;

import fr.ece.simulation.engine.ContenuScenario;
import fr.ece.simulation.engine.Decision;
import fr.ece.simulation.engine.DecisionInvalideException;
import fr.ece.simulation.engine.EtatSimulation;
import fr.ece.simulation.engine.Moteur;
import fr.ece.simulation.scenario.services.ScenarioService;
import fr.ece.simulation.scenario.services.ScenarioService.VersionPubliee;
import fr.ece.simulation.security.services.UtilisateurCourant;
import fr.ece.simulation.shared.exceptions.ConflitException;
import fr.ece.simulation.shared.exceptions.DonneesInvalidesException;
import fr.ece.simulation.shared.exceptions.RessourceIntrouvableException;
import fr.ece.simulation.shared.outbox.Outbox;
import fr.ece.simulation.simulation.dtos.request.DemarrerSimulationRequest;
import fr.ece.simulation.simulation.dtos.response.JourResponse;
import fr.ece.simulation.simulation.dtos.response.RejeuResponse;
import fr.ece.simulation.simulation.dtos.response.SimulationClasseResponse;
import fr.ece.simulation.simulation.dtos.response.SimulationResponse;
import fr.ece.simulation.simulation.dtos.response.SimulationResumeResponse;
import fr.ece.simulation.simulation.entities.Simulation;
import fr.ece.simulation.simulation.entities.SimulationDay;
import fr.ece.simulation.simulation.entities.SimulationStatus;
import fr.ece.simulation.simulation.mapper.SimulationMapper;
import fr.ece.simulation.simulation.repository.SimulationDayRepository;
import fr.ece.simulation.simulation.repository.SimulationRepository;
import fr.ece.simulation.simulation.services.DecisionsDuJour.DecisionConfirmee;
import java.security.SecureRandom;
import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/** Démarrage, passage au jour suivant, lecture et rejeu d'une simulation. */
@Service
public class SimulationService {

  private final SimulationRepository simulations;
  private final SimulationDayRepository jours;
  private final SimulationMapper mapper;
  private final ScenarioService scenarios;
  private final DecisionsDuJour decisions;
  private final UtilisateurCourant utilisateur;
  private final Outbox outbox;
  private final SecureRandom hasard = new SecureRandom();

  public SimulationService(
      SimulationRepository simulations,
      SimulationDayRepository jours,
      SimulationMapper mapper,
      ScenarioService scenarios,
      DecisionsDuJour decisions,
      UtilisateurCourant utilisateur,
      Outbox outbox) {
    this.simulations = simulations;
    this.jours = jours;
    this.mapper = mapper;
    this.scenarios = scenarios;
    this.decisions = decisions;
    this.utilisateur = utilisateur;
    this.outbox = outbox;
  }

  /** Démarre sur la dernière version publiée et enregistre le jour 0. */
  @Transactional
  public SimulationResponse demarrer(DemarrerSimulationRequest requete) {
    if (requete == null || requete.scenarioId() == null) {
      throw new DonneesInvalidesException(List.of("scenarioId est obligatoire"));
    }
    VersionPubliee version = scenarios.versionPubliee(requete.scenarioId());
    EtatSimulation etat = Moteur.etatInitial(version.contenu());
    long graine = requete.seed() != null ? requete.seed() : hasard.nextLong();
    Simulation simulation =
        simulations.save(
            new Simulation(
                null,
                version.versionId(),
                utilisateur.organisationId(),
                utilisateur.id(),
                Moteur.VERSION,
                graine,
                SimulationStatus.IN_PROGRESS,
                0,
                null,
                null,
                null));
    enregistrerJour(simulation.id(), etat);
    Simulation creee = simulations.findById(simulation.id()).orElseThrow();
    publier(EvenementSimulation.DEMARREE, creee, requete.scenarioId(), etat, version.contenu());
    return mapper.versReponse(creee, etat);
  }

  /** Simulations de l'utilisateur courant dans sa classe, la plus récente d'abord. */
  @Transactional(readOnly = true)
  public List<SimulationResumeResponse> lister() {
    return simulations
        .findByOrganizationIdAndStudentIdOrderByCreatedAtDesc(
            utilisateur.organisationId(), utilisateur.id())
        .stream()
        .map(s -> {
          UUID scenarioId = scenarios.scenarioDeVersion(s.scenarioVersionId());
          return new SimulationResumeResponse(
              s.id(),
              scenarioId,
              scenarios.lire(scenarioId).title(),
              s.status(),
              s.currentDay(),
              s.createdAt());
        })
        .toList();
  }

  /** Simulations de toute la classe de l'utilisateur, avec le score des terminées. */
  @Transactional(readOnly = true)
  public List<SimulationClasseResponse> listerClasse() {
    return simulations
        .findByOrganizationIdOrderByCreatedAtDesc(utilisateur.organisationId())
        .stream()
        .map(s -> {
          UUID scenarioId = scenarios.scenarioDeVersion(s.scenarioVersionId());
          EtatSimulation.Score score =
              s.status() == SimulationStatus.FINISHED
                  ? etatDuJour(s.id(), s.currentDay()).score()
                  : null;
          return new SimulationClasseResponse(
              s.id(),
              scenarioId,
              s.studentId(),
              scenarios.lire(scenarioId).title(),
              s.status(),
              s.currentDay(),
              score,
              s.createdAt());
        })
        .toList();
  }

  @Transactional(readOnly = true)
  public SimulationResponse lire(UUID id) {
    Simulation simulation = trouver(id);
    return mapper.versReponse(simulation, etatDuJour(id, simulation.currentDay()));
  }

  /**
   * Passe au jour suivant. {@code versionAttendue} vient de l'en-tête {@code If-Match} (facultatif)
   * : 409 si l'état a changé. Une décision devenue impossible est annulée, les autres s'appliquent.
   */
  @Transactional
  public SimulationResponse avancer(UUID id, Long versionAttendue) {
    Simulation simulation = trouver(id);
    if (versionAttendue != null && !versionAttendue.equals(simulation.stateVersion())) {
      throw new ConflitException("l'état a changé entre-temps, rechargez-le");
    }
    if (simulation.status() == SimulationStatus.FINISHED) {
      throw new ConflitException("la simulation est terminée");
    }
    if (!Moteur.VERSION.equals(simulation.engineVersion())) {
      throw new ConflitException("simulation créée avec une autre version du moteur");
    }
    ContenuScenario contenu = scenarios.contenuDeVersion(simulation.scenarioVersionId());
    EtatSimulation etat = etatDuJour(id, simulation.currentDay());
    int jour = simulation.currentDay() + 1;

    List<DecisionConfirmee> retenues = new ArrayList<>(decisions.aAppliquer(id, jour));
    List<UUID> annulees = new ArrayList<>();
    EtatSimulation suivant;
    while (true) {
      try {
        suivant =
            Moteur.avancerUnJour(
                etat,
                contenu,
                retenues.stream().map(DecisionConfirmee::commande).toList(),
                simulation.seed());
        break;
      } catch (DecisionInvalideException e) {
        DecisionConfirmee refusee =
            retenues.stream().filter(d -> d.commande() == e.decision()).findFirst().orElseThrow();
        retenues.remove(refusee);
        annulees.add(refusee.id());
      }
    }
    decisions.marquerAppliquees(retenues.stream().map(DecisionConfirmee::id).toList());
    decisions.marquerAnnulees(annulees);

    enregistrerJour(id, suivant);
    Simulation avancee =
        simulations.save(
            new Simulation(
                simulation.id(),
                simulation.scenarioVersionId(),
                simulation.organizationId(),
                simulation.studentId(),
                simulation.engineVersion(),
                simulation.seed(),
                suivant.termine() ? SimulationStatus.FINISHED : SimulationStatus.IN_PROGRESS,
                jour,
                simulation.stateVersion(),
                suivant.score() == null ? null : mapper.versJson(suivant.score()),
                simulation.createdAt()));
    publier(
        EvenementSimulation.JOUR_AVANCE,
        avancee,
        scenarios.scenarioDeVersion(simulation.scenarioVersionId()),
        suivant,
        contenu);
    return mapper.versReponse(avancee, suivant);
  }

  @Transactional(readOnly = true)
  public JourResponse jour(UUID id, int numero) {
    Simulation simulation = trouver(id);
    if (numero < 0 || numero > simulation.currentDay()) {
      throw new RessourceIntrouvableException("jour introuvable : " + numero);
    }
    return new JourResponse(numero, etatDuJour(id, numero));
  }

  @Transactional(readOnly = true)
  public EtatSimulation.Score score(UUID id) {
    Simulation simulation = trouver(id);
    if (simulation.status() != SimulationStatus.FINISHED) {
      throw new ConflitException("le score n'est disponible qu'à la fin de la simulation");
    }
    return etatDuJour(id, simulation.currentDay()).score();
  }

  /**
   * Rejoue la simulation sans IA, depuis le jour 0, avec les décisions appliquées, et compare à
   * chaque jour enregistré (même version du moteur, même graine, mêmes décisions).
   */
  @Transactional(readOnly = true)
  public RejeuResponse rejouer(UUID id) {
    Simulation simulation = trouver(id);
    if (!Moteur.VERSION.equals(simulation.engineVersion())) {
      throw new ConflitException("simulation créée avec une autre version du moteur");
    }
    ContenuScenario contenu = scenarios.contenuDeVersion(simulation.scenarioVersionId());
    List<SimulationDay> enregistres = jours.findBySimulationIdOrderByDayNumber(id);
    EtatSimulation etat = Moteur.etatInitial(contenu);
    for (SimulationDay jour : enregistres) {
      if (jour.dayNumber() > 0) {
        List<Decision> appliquees = decisions.appliquees(id, jour.dayNumber());
        etat = Moteur.avancerUnJour(etat, contenu, appliquees, simulation.seed());
      }
      if (!etat.equals(mapper.versEtat(jour.state()))) {
        return new RejeuResponse(false, jour.dayNumber(), jour.dayNumber());
      }
    }
    return new RejeuResponse(true, enregistres.size(), null);
  }

  /** Ce qu'il faut pour valider une décision : état courant, scénario et graine (usage interne). */
  public record Contexte(
      UUID simulationId,
      SimulationStatus status,
      int jourCourant,
      long stateVersion,
      long graine,
      EtatSimulation etat,
      ContenuScenario contenu) {}

  @Transactional(readOnly = true)
  public Contexte contexte(UUID id) {
    Simulation s = trouver(id);
    return new Contexte(
        s.id(),
        s.status(),
        s.currentDay(),
        s.stateVersion(),
        s.seed(),
        etatDuJour(id, s.currentDay()),
        scenarios.contenuDeVersion(s.scenarioVersionId()));
  }

  // --- Interne -------------------------------------------------------------------------------

  private void publier(
      String type, Simulation s, UUID scenarioId, EtatSimulation etat, ContenuScenario contenu) {
    int total = contenu.taches().stream().mapToInt(t -> t.effort() * 2).sum();
    int reste = etat.taches().stream().mapToInt(EtatSimulation.EtatTache::resteDemiJours).sum();
    int avancement = total == 0 ? 100 : Math.max(0, (total - reste) * 100 / total);
    outbox.publier(
        EvenementSimulation.AGREGAT,
        s.id(),
        type,
        new EvenementSimulation(
            s.id(),
            s.organizationId(),
            s.studentId(),
            scenarioId,
            s.scenarioVersionId(),
            s.stateVersion(),
            etat.jour(),
            s.status().name(),
            etat.cout(),
            contenu.metadonnees().budget(),
            etat.qualite(),
            etat.satisfaction(),
            etat.echeance(),
            avancement,
            etat.evenements(),
            etat.score()));
  }

  private void enregistrerJour(UUID simulationId, EtatSimulation etat) {
    jours.save(
        new SimulationDay(
            null,
            simulationId,
            etat.jour(),
            mapper.versJson(etat),
            mapper.versJson(etat.evenements()),
            null));
  }

  private EtatSimulation etatDuJour(UUID simulationId, int numero) {
    return jours
        .findBySimulationIdAndDayNumber(simulationId, numero)
        .map(j -> mapper.versEtat(j.state()))
        .orElseThrow(() -> new IllegalStateException("jour absent : " + numero));
  }

  /** Une simulation d'une autre classe est invisible : 404. */
  private Simulation trouver(UUID id) {
    return simulations
        .findById(id)
        .filter(s -> s.organizationId().equals(utilisateur.organisationId()))
        .orElseThrow(() -> new RessourceIntrouvableException("simulation introuvable : " + id));
  }
}
