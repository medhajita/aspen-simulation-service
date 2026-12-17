package fr.ece.simulation.decision.services;

import fr.ece.simulation.decision.dtos.request.ProposerRequest;
import fr.ece.simulation.decision.dtos.response.DecisionResponse;
import fr.ece.simulation.decision.dtos.response.ProposalResponse;
import fr.ece.simulation.decision.dtos.response.SuggestionResponse;
import fr.ece.simulation.decision.entities.Decision;
import fr.ece.simulation.decision.entities.DecisionStatus;
import fr.ece.simulation.decision.entities.Proposal;
import fr.ece.simulation.decision.entities.ProposalSource;
import fr.ece.simulation.decision.entities.ProposalStatus;
import fr.ece.simulation.decision.mapper.CommandeMapper;
import fr.ece.simulation.decision.repository.DecisionRepository;
import fr.ece.simulation.decision.repository.ProposalRepository;
import fr.ece.simulation.engine.ContenuScenario.ModeleDecision;
import fr.ece.simulation.engine.DecisionInvalideException;
import fr.ece.simulation.engine.Moteur;
import fr.ece.simulation.shared.exceptions.ConflitException;
import fr.ece.simulation.shared.exceptions.DonneesInvalidesException;
import fr.ece.simulation.shared.exceptions.ExpireException;
import fr.ece.simulation.shared.exceptions.RessourceIntrouvableException;
import fr.ece.simulation.simulation.entities.SimulationStatus;
import fr.ece.simulation.simulation.services.SimulationService;
import fr.ece.simulation.simulation.services.SimulationService.Contexte;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;
import java.util.UUID;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import tools.jackson.databind.JsonNode;

/**
 * Parcours d'une décision (CLAUDE.md §6) : suggestion ou commande, proposition (10 minutes),
 * confirmation avec revalidation, décision {@code PENDING} pour le lendemain, annulation possible
 * tant que le jour n'a pas avancé.
 */
@Service
public class DecisionService {

  static final Duration DUREE_PROPOSITION = Duration.ofMinutes(10);

  private final SimulationService simulations;
  private final ProposalRepository propositions;
  private final DecisionRepository decisions;
  private final CommandeMapper mapper;

  public DecisionService(
      SimulationService simulations,
      ProposalRepository propositions,
      DecisionRepository decisions,
      CommandeMapper mapper) {
    this.simulations = simulations;
    this.propositions = propositions;
    this.decisions = decisions;
    this.mapper = mapper;
  }

  /** Décisions possibles pour demain, compatibles avec celles déjà confirmées. */
  @Transactional(readOnly = true)
  public List<SuggestionResponse> suggestions(UUID simulationId) {
    Contexte ctx = simulations.contexte(simulationId);
    if (ctx.status() == SimulationStatus.FINISHED) {
      return List.of();
    }
    List<fr.ece.simulation.engine.Decision> enAttente = enAttente(ctx);
    return Moteur.decisionsPossibles(ctx.etat(), ctx.contenu()).stream()
        .filter(d -> refus(ctx, enAttente, d).isEmpty())
        .map(d -> {
          ModeleDecision m = ctx.contenu().modele(d.type()).orElseThrow();
          return new SuggestionResponse(
              mapper.versNoeud(d), m.cout(), m.baisseQualite(), m.baisseSatisfaction());
        })
        .toList();
  }

  /** Crée une proposition à partir d'une commande complète (chemin « suggestion »). */
  @Transactional
  public ProposalResponse proposer(UUID simulationId, ProposerRequest requete) {
    return creer(
        simulationId,
        requete == null ? null : requete.command(),
        ProposalSource.SUGGESTED,
        null,
        null);
  }

  /**
   * Crée une proposition à partir de la sortie de l'IA (chemin « texte libre »). La sortie est
   * revalidée comme toute commande : l'IA ne modifie jamais l'état.
   */
  @Transactional
  public ProposalResponse proposerDepuisIA(
      UUID simulationId, UUID aiJobId, String texte, JsonNode commande) {
    return creer(simulationId, commande, ProposalSource.FREE_TEXT, texte, aiJobId);
  }

  private ProposalResponse creer(
      UUID simulationId, JsonNode source, ProposalSource origine, String texte, UUID aiJobId) {
    Contexte ctx = simulations.contexte(simulationId);
    ouverte(ctx);
    fr.ece.simulation.engine.Decision commande = mapper.versCommande(source);
    verifier(ctx, commande);
    Proposal proposition =
        propositions.save(
            new Proposal(
                null,
                simulationId,
                aiJobId,
                origine,
                texte,
                mapper.versJson(commande),
                ctx.stateVersion(),
                ProposalStatus.PENDING,
                Instant.now().plus(DUREE_PROPOSITION),
                null));
    return versReponse(proposition);
  }

  /**
   * Confirme une proposition : 410 si expirée, 409 si l'état a changé, 422 si la commande n'est
   * plus valide. Crée une décision {@code PENDING} qui s'applique le lendemain.
   */
  @Transactional
  public DecisionResponse confirmer(UUID propositionId) {
    Proposal p =
        propositions
            .findById(propositionId)
            .orElseThrow(() -> new RessourceIntrouvableException("proposition introuvable"));
    Contexte ctx = simulations.contexte(p.simulationId());
    if (p.status() == ProposalStatus.EXPIRED) {
      throw new ExpireException("proposition expirée");
    }
    if (p.status() != ProposalStatus.PENDING) {
      throw new ConflitException("proposition déjà confirmée");
    }
    if (Instant.now().isAfter(p.expiresAt())) {
      propositions.save(avecStatut(p, ProposalStatus.EXPIRED));
      throw new ExpireException("proposition expirée");
    }
    if (p.expectedStateVersion() != ctx.stateVersion()) {
      throw new ConflitException("l'état a changé depuis la proposition");
    }
    ouverte(ctx);
    fr.ece.simulation.engine.Decision commande = mapper.versCommande(p.command());
    verifier(ctx, commande);
    propositions.save(avecStatut(p, ProposalStatus.CONFIRMED));
    Decision decision =
        decisions.save(
            new Decision(
                null,
                p.simulationId(),
                p.id(),
                p.command(),
                ctx.jourCourant() + 1,
                DecisionStatus.PENDING,
                null));
    return versReponse(decisions.findById(decision.id()).orElseThrow());
  }

  @Transactional(readOnly = true)
  public List<DecisionResponse> lister(UUID simulationId) {
    simulations.contexte(simulationId);
    return decisions.findBySimulationIdOrderByCreatedAt(simulationId).stream()
        .map(this::versReponse)
        .toList();
  }

  /** Annule une décision {@code PENDING} tant que son jour n'est pas passé. */
  @Transactional
  public void annuler(UUID decisionId) {
    Decision d =
        decisions
            .findById(decisionId)
            .orElseThrow(() -> new RessourceIntrouvableException("décision introuvable"));
    Contexte ctx = simulations.contexte(d.simulationId());
    if (d.status() != DecisionStatus.PENDING || d.applyOnDay() <= ctx.jourCourant()) {
      throw new ConflitException("seule une décision en attente peut être annulée");
    }
    decisions.save(
        new Decision(
            d.id(),
            d.simulationId(),
            d.proposalId(),
            d.command(),
            d.applyOnDay(),
            DecisionStatus.CANCELLED,
            d.createdAt()));
  }

  // --- Interne -------------------------------------------------------------------------------

  private static void ouverte(Contexte ctx) {
    if (ctx.status() == SimulationStatus.FINISHED) {
      throw new ConflitException("la simulation est terminée");
    }
  }

  private void verifier(Contexte ctx, fr.ece.simulation.engine.Decision commande) {
    refus(ctx, enAttente(ctx), commande)
        .ifPresent(raison -> {
          throw new DonneesInvalidesException(List.of(raison));
        });
  }

  private List<fr.ece.simulation.engine.Decision> enAttente(Contexte ctx) {
    return decisions
        .findBySimulationIdAndApplyOnDayAndStatusOrderByCreatedAt(
            ctx.simulationId(), ctx.jourCourant() + 1, DecisionStatus.PENDING)
        .stream()
        .map(d -> mapper.versCommande(d.command()))
        .toList();
  }

  /**
   * Essai à blanc du jour suivant avec les décisions déjà confirmées puis la nouvelle : même
   * validation que lors du vrai passage du jour.
   */
  private static Optional<String> refus(
      Contexte ctx,
      List<fr.ece.simulation.engine.Decision> enAttente,
      fr.ece.simulation.engine.Decision commande) {
    List<fr.ece.simulation.engine.Decision> essai = new ArrayList<>(enAttente);
    essai.add(commande);
    while (true) {
      try {
        Moteur.avancerUnJour(ctx.etat(), ctx.contenu(), essai, ctx.graine());
        return Optional.empty();
      } catch (DecisionInvalideException e) {
        if (e.decision() == commande) {
          return Optional.of(e.getMessage());
        }
        if (!essai.remove(e.decision())) {
          return Optional.of(e.getMessage());
        }
      }
    }
  }

  private static Proposal avecStatut(Proposal p, ProposalStatus statut) {
    return new Proposal(
        p.id(),
        p.simulationId(),
        p.aiJobId(),
        p.source(),
        p.originalText(),
        p.command(),
        p.expectedStateVersion(),
        statut,
        p.expiresAt(),
        p.createdAt());
  }

  private ProposalResponse versReponse(Proposal p) {
    return new ProposalResponse(
        p.id(),
        p.simulationId(),
        p.source(),
        p.originalText(),
        mapper.versNoeud(p.command()),
        p.expectedStateVersion(),
        p.status(),
        p.expiresAt());
  }

  private DecisionResponse versReponse(Decision d) {
    return new DecisionResponse(
        d.id(),
        d.simulationId(),
        d.proposalId(),
        mapper.versNoeud(d.command()),
        d.applyOnDay(),
        d.status(),
        d.createdAt());
  }
}
