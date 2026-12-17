package fr.ece.simulation.decision.dtos.response;

import fr.ece.simulation.decision.entities.ProposalSource;
import fr.ece.simulation.decision.entities.ProposalStatus;
import java.time.Instant;
import java.util.UUID;
import tools.jackson.databind.JsonNode;

public record ProposalResponse(
    UUID id,
    UUID simulationId,
    ProposalSource source,
    String originalText,
    JsonNode command,
    long expectedStateVersion,
    ProposalStatus status,
    Instant expiresAt) {}
