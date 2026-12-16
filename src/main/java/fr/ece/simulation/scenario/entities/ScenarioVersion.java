package fr.ece.simulation.scenario.entities;

import fr.ece.simulation.shared.jdbc.Json;
import java.time.Instant;
import java.util.UUID;
import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.ReadOnlyProperty;
import org.springframework.data.relational.core.mapping.Table;

/** Table {@code scenario_versions}. Une version publiée ne change jamais. */
@Table("scenario_versions")
public record ScenarioVersion(
    @Id UUID id,
    UUID scenarioId,
    int versionNumber,
    Json content,
    String contentHash,
    boolean defaultsValidated,
    Instant publishedAt,
    @ReadOnlyProperty Instant createdAt) {

  public ScenarioVersion withId(UUID id) {
    return new ScenarioVersion(
        id,
        scenarioId,
        versionNumber,
        content,
        contentHash,
        defaultsValidated,
        publishedAt,
        createdAt);
  }
}
