package fr.ece.simulation.shared.entities;

import fr.ece.simulation.shared.jdbc.Json;
import java.time.Instant;
import java.util.UUID;
import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.ReadOnlyProperty;
import org.springframework.data.relational.core.mapping.Table;

/** Table {@code idempotency_keys} : réponses mémorisées 24 h par {@code Idempotency-Key}. */
@Table("idempotency_keys")
public record IdempotencyKey(
    @Id UUID id,
    String scope,
    String idempotencyKey,
    String requestHash,
    Json response,
    Instant expiresAt,
    @ReadOnlyProperty Instant createdAt) {

  public IdempotencyKey withId(UUID id) {
    return new IdempotencyKey(
        id, scope, idempotencyKey, requestHash, response, expiresAt, createdAt);
  }
}
