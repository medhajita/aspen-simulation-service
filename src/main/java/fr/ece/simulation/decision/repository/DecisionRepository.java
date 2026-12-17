package fr.ece.simulation.decision.repository;

import fr.ece.simulation.decision.entities.Decision;
import fr.ece.simulation.decision.entities.DecisionStatus;
import java.util.List;
import java.util.UUID;
import org.springframework.data.repository.ListCrudRepository;

public interface DecisionRepository extends ListCrudRepository<Decision, UUID> {

  List<Decision> findBySimulationIdAndApplyOnDayAndStatusOrderByCreatedAt(
      UUID simulationId, int applyOnDay, DecisionStatus status);

  List<Decision> findBySimulationIdOrderByCreatedAt(UUID simulationId);
}
