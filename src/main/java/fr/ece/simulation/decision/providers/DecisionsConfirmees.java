package fr.ece.simulation.decision.providers;

import fr.ece.simulation.decision.entities.Decision;
import fr.ece.simulation.decision.entities.DecisionStatus;
import fr.ece.simulation.decision.mapper.CommandeMapper;
import fr.ece.simulation.decision.repository.DecisionRepository;
import fr.ece.simulation.simulation.services.DecisionsDuJour;
import java.util.List;
import java.util.UUID;
import org.springframework.stereotype.Component;

/** Implémentation du port {@link DecisionsDuJour} sur la table {@code decisions}. */
@Component
class DecisionsConfirmees implements DecisionsDuJour {

  private final DecisionRepository decisions;
  private final CommandeMapper mapper;

  DecisionsConfirmees(DecisionRepository decisions, CommandeMapper mapper) {
    this.decisions = decisions;
    this.mapper = mapper;
  }

  @Override
  public List<DecisionConfirmee> aAppliquer(UUID simulationId, int jour) {
    return parStatut(simulationId, jour, DecisionStatus.PENDING).stream()
        .map(d -> new DecisionConfirmee(d.id(), mapper.versCommande(d.command())))
        .toList();
  }

  @Override
  public void marquerAppliquees(List<UUID> ids) {
    changerStatut(ids, DecisionStatus.APPLIED);
  }

  @Override
  public void marquerAnnulees(List<UUID> ids) {
    changerStatut(ids, DecisionStatus.CANCELLED);
  }

  @Override
  public List<fr.ece.simulation.engine.Decision> appliquees(UUID simulationId, int jour) {
    return parStatut(simulationId, jour, DecisionStatus.APPLIED).stream()
        .map(d -> mapper.versCommande(d.command()))
        .toList();
  }

  private List<Decision> parStatut(UUID simulationId, int jour, DecisionStatus statut) {
    return decisions.findBySimulationIdAndApplyOnDayAndStatusOrderByCreatedAt(
        simulationId, jour, statut);
  }

  private void changerStatut(List<UUID> ids, DecisionStatus statut) {
    for (Decision d : decisions.findAllById(ids)) {
      decisions.save(
          new Decision(
              d.id(),
              d.simulationId(),
              d.proposalId(),
              d.command(),
              d.applyOnDay(),
              statut,
              d.createdAt()));
    }
  }
}
