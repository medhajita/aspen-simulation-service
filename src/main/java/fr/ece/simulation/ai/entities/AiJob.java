package fr.ece.simulation.ai.entities;

import fr.ece.simulation.shared.jdbc.Json;
import java.time.Instant;
import java.util.UUID;
import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.ReadOnlyProperty;
import org.springframework.data.relational.core.mapping.Table;

/** Table {@code ai_jobs}. */
@Table("ai_jobs")
public record AiJob(
    @Id UUID id,
    UUID simulationId,
    String studentId,
    String inputText,
    AiJobStatus status,
    Json result,
    int attempts,
    @ReadOnlyProperty Instant createdAt) {

  public AiJob withId(UUID id) {
    return new AiJob(id, simulationId, studentId, inputText, status, result, attempts, createdAt);
  }
}
