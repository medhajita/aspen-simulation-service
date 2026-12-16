package fr.ece.simulation.simulation.entities;

import fr.ece.simulation.shared.jdbc.Json;
import java.time.Instant;
import java.util.UUID;
import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.ReadOnlyProperty;
import org.springframework.data.annotation.Version;
import org.springframework.data.relational.core.mapping.Table;

/**
 * Table {@code simulations}.
 *
 * <p>{@code stateVersion} est le verrou optimiste : une mise à jour sur une version périmée échoue
 * (réponse 409, en-tête {@code If-Match}).
 */
@Table("simulations")
public record Simulation(
    @Id UUID id,
    UUID scenarioVersionId,
    String organizationId,
    String studentId,
    String engineVersion,
    long seed,
    SimulationStatus status,
    int currentDay,
    @Version Long stateVersion,
    Json finalScore,
    @ReadOnlyProperty Instant createdAt) {

  public Simulation withId(UUID id) {
    return new Simulation(
        id,
        scenarioVersionId,
        organizationId,
        studentId,
        engineVersion,
        seed,
        status,
        currentDay,
        stateVersion,
        finalScore,
        createdAt);
  }

  public Simulation withStateVersion(Long stateVersion) {
    return new Simulation(
        id,
        scenarioVersionId,
        organizationId,
        studentId,
        engineVersion,
        seed,
        status,
        currentDay,
        stateVersion,
        finalScore,
        createdAt);
  }
}
