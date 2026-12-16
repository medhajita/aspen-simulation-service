package fr.ece.simulation.decision.repository;

import fr.ece.simulation.decision.entities.Decision;
import java.util.UUID;
import org.springframework.data.repository.ListCrudRepository;

public interface DecisionRepository extends ListCrudRepository<Decision, UUID> {}
