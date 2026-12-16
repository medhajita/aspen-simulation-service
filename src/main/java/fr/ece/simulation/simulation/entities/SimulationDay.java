package fr.ece.simulation.simulation.entities;

import fr.ece.simulation.shared.jdbc.Json;
import java.time.Instant;
import java.util.UUID;
import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.ReadOnlyProperty;
import org.springframework.data.relational.core.mapping.Table;

/** Table {@code simulation_days} : état complet d'un jour et ses événements. */
@Table("simulation_days")
public record SimulationDay(
    @Id UUID id,
    UUID simulationId,
    int dayNumber,
    Json state,
    Json events,
    @ReadOnlyProperty Instant createdAt) {

  public SimulationDay withId(UUID id) {
    return new SimulationDay(id, simulationId, dayNumber, state, events, createdAt);
  }
}
