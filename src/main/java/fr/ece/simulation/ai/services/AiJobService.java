package fr.ece.simulation.ai.services;

import fr.ece.simulation.ai.dtos.request.InterpretationRequest;
import fr.ece.simulation.ai.dtos.response.JobAccepteResponse;
import fr.ece.simulation.ai.dtos.response.JobResponse;
import fr.ece.simulation.ai.entities.AiJob;
import fr.ece.simulation.ai.entities.AiJobStatus;
import fr.ece.simulation.ai.repository.AiJobRepository;
import fr.ece.simulation.decision.dtos.response.ProposalResponse;
import fr.ece.simulation.decision.services.DecisionService;
import fr.ece.simulation.engine.EtatSimulation;
import fr.ece.simulation.security.services.UtilisateurCourant;
import fr.ece.simulation.shared.exceptions.ConflitException;
import fr.ece.simulation.shared.exceptions.DonneesInvalidesException;
import fr.ece.simulation.shared.exceptions.QuotaDepasseException;
import fr.ece.simulation.shared.exceptions.RessourceIntrouvableException;
import fr.ece.simulation.shared.exceptions.ServiceIndisponibleException;
import fr.ece.simulation.shared.jdbc.Json;
import fr.ece.simulation.simulation.entities.SimulationStatus;
import fr.ece.simulation.simulation.services.SimulationService;
import fr.ece.simulation.simulation.services.SimulationService.Contexte;
import jakarta.annotation.PreDestroy;
import java.time.Duration;
import java.time.Instant;
import java.util.List;
import java.util.UUID;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.TimeoutException;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

/**
 * Interprétations IA asynchrones (CLAUDE.md §6 et §9) : 202 + jobId, une seule inférence à la fois
 * (file), quota par étudiant, délais configurables. La sortie de l'IA devient une proposition
 * seulement après validation stricte.
 */
@Service
public class AiJobService {

  private static final Logger LOG = LoggerFactory.getLogger(AiJobService.class);
  static final int TAILLE_MAX_TEXTE = 500;
  private static final List<AiJobStatus> ACTIFS = List.of(AiJobStatus.QUEUED, AiJobStatus.RUNNING);

  private final AiJobRepository jobs;
  private final InterpreteurIA interpreteur;
  private final SimulationService simulations;
  private final DecisionService decisions;
  private final UtilisateurCourant utilisateur;
  private final JsonMapper jsonMapper;
  private final int quotaParHeure;
  private final Duration attenteMaxFile;
  private final Duration delaiGlobal;

  /** Une seule inférence à la fois. */
  private final ExecutorService file = Executors.newSingleThreadExecutor();

  private final ExecutorService inference = Executors.newVirtualThreadPerTaskExecutor();

  public AiJobService(
      AiJobRepository jobs,
      InterpreteurIA interpreteur,
      SimulationService simulations,
      DecisionService decisions,
      UtilisateurCourant utilisateur,
      JsonMapper jsonMapper,
      @Value("${aspen.ia.quota-par-heure}") int quotaParHeure,
      @Value("${aspen.ia.attente-max-file}") Duration attenteMaxFile,
      @Value("${aspen.ia.delai-global}") Duration delaiGlobal) {
    this.jobs = jobs;
    this.interpreteur = interpreteur;
    this.simulations = simulations;
    this.decisions = decisions;
    this.utilisateur = utilisateur;
    this.jsonMapper = jsonMapper;
    this.quotaParHeure = quotaParHeure;
    this.attenteMaxFile = attenteMaxFile;
    this.delaiGlobal = delaiGlobal;
  }

  /** Met le texte en file et rend la main tout de suite (202). */
  public JobAccepteResponse soumettre(InterpretationRequest requete) {
    if (requete == null || requete.simulationId() == null) {
      throw new DonneesInvalidesException(List.of("simulationId est obligatoire"));
    }
    String texte = requete.text() == null ? "" : requete.text().strip();
    if (texte.isEmpty() || texte.length() > TAILLE_MAX_TEXTE) {
      throw new DonneesInvalidesException(
          List.of("le texte doit faire entre 1 et " + TAILLE_MAX_TEXTE + " caractères"));
    }
    Contexte ctx = simulations.contexte(requete.simulationId());
    if (ctx.status() == SimulationStatus.FINISHED) {
      throw new ConflitException("la simulation est terminée");
    }
    String etudiant = utilisateur.id();
    if (jobs.existsByStudentIdAndStatusIn(etudiant, ACTIFS)) {
      throw new QuotaDepasseException("une requête IA est déjà en cours");
    }
    if (jobs.countByStudentIdAndCreatedAtAfter(etudiant, Instant.now().minus(Duration.ofHours(1)))
        >= quotaParHeure) {
      throw new QuotaDepasseException(quotaParHeure + " requêtes IA par heure au maximum");
    }
    AiJob job =
        jobs.save(
            new AiJob(
                null, ctx.simulationId(), etudiant, texte, AiJobStatus.QUEUED, null, 0, null));
    file.submit(utilisateur.lier(() -> traiter(job.id())));
    return new JobAccepteResponse(job.id());
  }

  public JobResponse lire(UUID jobId) {
    AiJob job =
        jobs.findById(jobId)
            .orElseThrow(() -> new RessourceIntrouvableException("job introuvable"));
    simulations.contexte(job.simulationId());
    if (!job.studentId().equals(utilisateur.id())) {
      throw new RessourceIntrouvableException("job introuvable");
    }
    return new JobResponse(
        job.id(),
        job.simulationId(),
        job.status(),
        job.result() == null ? null : jsonMapper.readTree(job.result().valeur()),
        job.attempts(),
        job.createdAt());
  }

  // --- Traitement dans la file ---------------------------------------------------------------

  void traiter(UUID jobId) {
    AiJob job = jobs.findById(jobId).orElse(null);
    if (job == null) {
      return;
    }
    try {
      if (job.createdAt().plus(attenteMaxFile).isBefore(Instant.now())) {
        terminer(job, AiJobStatus.FAILED, erreur(503, "attente trop longue dans la file IA"));
        return;
      }
      job = jobs.save(avec(job, AiJobStatus.RUNNING, null, job.attempts() + 1));
      Contexte ctx = simulations.contexte(job.simulationId());
      String texte = job.inputText();
      String sortie =
          CompletableFuture.supplyAsync(
                  () -> interpreteur.interpreter(texte, contexteIA(ctx)), inference)
              .get(delaiGlobal.toMillis(), TimeUnit.MILLISECONDS);
      JsonNode commande = lireSortie(sortie);
      if (InterpreteurIA.TYPE_INCOMPRIS.equals(commande.path("type").asString(""))) {
        terminer(job, AiJobStatus.FAILED, erreur(422, "demande incomprise"));
        return;
      }
      ProposalResponse proposition =
          decisions.proposerDepuisIA(job.simulationId(), job.id(), texte, commande);
      ObjectNode resultat = jsonMapper.createObjectNode();
      resultat.set("proposal", jsonMapper.valueToTree(proposition));
      terminer(job, AiJobStatus.SUCCEEDED, resultat);
    } catch (DonneesInvalidesException e) {
      ObjectNode r = erreur(422, "commande invalide");
      r.withObject("error").set("details", jsonMapper.valueToTree(e.erreurs()));
      terminer(job, AiJobStatus.FAILED, r);
    } catch (ConflitException e) {
      terminer(job, AiJobStatus.FAILED, erreur(409, e.getMessage()));
    } catch (TimeoutException | ServiceIndisponibleException e) {
      terminer(job, AiJobStatus.FAILED, erreur(503, "IA indisponible"));
    } catch (Exception e) {
      Throwable cause = e.getCause();
      int code = cause instanceof ServiceIndisponibleException ? 503 : 500;
      LOG.error("échec du job IA {}", jobId, e);
      terminer(job, AiJobStatus.FAILED, erreur(code, code == 503 ? "IA indisponible" : "erreur"));
    }
  }

  /** Sortie de l'IA : un objet JSON, sinon 422. Jamais de correction automatique. */
  private JsonNode lireSortie(String sortie) {
    try {
      JsonNode noeud = jsonMapper.readTree(sortie == null ? "" : sortie);
      if (noeud != null && noeud.isObject()) {
        return noeud;
      }
    } catch (JacksonException e) {
      // traité ci-dessous
    }
    throw new DonneesInvalidesException(List.of("la sortie de l'IA n'est pas un objet JSON"));
  }

  private static ContexteIA contexteIA(Contexte ctx) {
    EtatSimulation etat = ctx.etat();
    String taches =
        etat.taches().stream()
            .map(t ->
                ctx.contenu()
                    .tache(t.id())
                    .map(d ->
                        "- tâche "
                            + t.id()
                            + " ("
                            + d.nom()
                            + ", rôle "
                            + d.roleRequis()
                            + ") : "
                            + (t.terminee()
                                ? "terminée"
                                : "reste " + t.resteDemiJours() / 2.0 + " j"))
                    .orElse(""))
            .collect(Collectors.joining("\n"));
    String personnes =
        etat.personnes().stream()
            .map(p ->
                ctx.contenu()
                    .personne(p.id())
                    .map(d ->
                        "- personne "
                            + p.id()
                            + " ("
                            + d.nom()
                            + ", rôle "
                            + d.role()
                            + ") : "
                            + (p.tacheId() == null ? "non affectée" : "sur " + p.tacheId()))
                    .orElse(""))
            .collect(Collectors.joining("\n"));
    String description =
        "Jour "
            + etat.jour()
            + ", échéance jour "
            + etat.echeance()
            + "\n"
            + taches
            + "\n"
            + personnes;
    return new ContexteIA(
        description,
        etat.taches().stream().map(EtatSimulation.EtatTache::id).toList(),
        etat.personnes().stream().map(EtatSimulation.EtatPersonne::id).toList(),
        ctx.contenu().modelesDecision().stream().map(m -> m.type().name()).distinct().toList());
  }

  private ObjectNode erreur(int code, String message) {
    ObjectNode r = jsonMapper.createObjectNode();
    ObjectNode e = r.putObject("error");
    e.put("code", code);
    e.put("message", message);
    return r;
  }

  private void terminer(AiJob job, AiJobStatus statut, JsonNode resultat) {
    jobs.save(avec(job, statut, Json.of(jsonMapper.writeValueAsString(resultat)), job.attempts()));
  }

  private static AiJob avec(AiJob j, AiJobStatus statut, Json resultat, int tentatives) {
    return new AiJob(
        j.id(),
        j.simulationId(),
        j.studentId(),
        j.inputText(),
        statut,
        resultat,
        tentatives,
        j.createdAt());
  }

  @PreDestroy
  void arreter() {
    file.shutdownNow();
    inference.shutdownNow();
  }
}
