package fr.ece.simulation.shared.entities;

import fr.ece.simulation.shared.jdbc.Json;
import java.time.Instant;
import java.util.UUID;
import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.ReadOnlyProperty;
import org.springframework.data.relational.core.mapping.Table;

/** Table {@code outbox_events} : alimente les vues MongoDB de façon asynchrone. */
@Table("outbox_events")
public record OutboxEvent(
    @Id UUID id,
    String aggregateType,
    UUID aggregateId,
    String eventType,
    Json payload,
    OutboxEventStatus status,
    @ReadOnlyProperty Instant createdAt) {

  public OutboxEvent withId(UUID id) {
    return new OutboxEvent(id, aggregateType, aggregateId, eventType, payload, status, createdAt);
  }
}
