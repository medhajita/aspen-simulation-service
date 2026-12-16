package fr.ece.simulation.scenario.entities;

import java.time.Instant;
import java.util.UUID;
import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.ReadOnlyProperty;
import org.springframework.data.relational.core.mapping.Table;

/** Table {@code scenarios}. */
@Table("scenarios")
public record Scenario(
    @Id UUID id,
    String organizationId,
    String ownerId,
    String title,
    ScenarioStatus status,
    ScenarioSource source,
    String sourceProjectId,
    @ReadOnlyProperty Instant createdAt) {

  public Scenario withId(UUID id) {
    return new Scenario(
        id, organizationId, ownerId, title, status, source, sourceProjectId, createdAt);
  }
}
