package fr.ece.simulation.decision.entities;

import fr.ece.simulation.shared.jdbc.Json;
import java.time.Instant;
import java.util.UUID;
import org.springframework.data.annotation.Id;
import org.springframework.data.annotation.ReadOnlyProperty;
import org.springframework.data.relational.core.mapping.Table;

/** Table {@code proposals}. */
@Table("proposals")
public record Proposal(
    @Id UUID id,
    UUID simulationId,
    UUID aiJobId,
    ProposalSource source,
    String originalText,
    Json command,
    long expectedStateVersion,
    ProposalStatus status,
    Instant expiresAt,
    @ReadOnlyProperty Instant createdAt) {

  public Proposal withId(UUID id) {
    return new Proposal(
        id,
        simulationId,
        aiJobId,
        source,
        originalText,
        command,
        expectedStateVersion,
        status,
        expiresAt,
        createdAt);
  }
}
