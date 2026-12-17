package fr.ece.simulation.ai.repository;

import fr.ece.simulation.ai.entities.AiJob;
import fr.ece.simulation.ai.entities.AiJobStatus;
import java.time.Instant;
import java.util.Collection;
import java.util.UUID;
import org.springframework.data.repository.ListCrudRepository;

public interface AiJobRepository extends ListCrudRepository<AiJob, UUID> {

  long countByStudentIdAndCreatedAtAfter(String studentId, Instant depuis);

  boolean existsByStudentIdAndStatusIn(String studentId, Collection<AiJobStatus> statuts);
}
