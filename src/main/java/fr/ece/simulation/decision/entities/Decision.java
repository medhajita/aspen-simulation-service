package fr.ece.simulation.decision.entities;

import fr.ece.simulation.shared.jdbc.Json;
import java.time.Instant;
import java.util.UUID;
import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.ReadOnlyProperty;
import org.springframework.data.relational.core.mapping.Table;

/** Table {@code decisions}. S'applique le lendemain ({@code applyOnDay}). */
@Table("decisions")
public record Decision(
    @Id UUID id,
    UUID simulationId,
    UUID proposalId,
    Json command,
    int applyOnDay,
    DecisionStatus status,
    @ReadOnlyProperty Instant createdAt) {

  public Decision withId(UUID id) {
    return new Decision(id, simulationId, proposalId, command, applyOnDay, status, createdAt);
  }
}
