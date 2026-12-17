package fr.ece.simulation.decision.dtos.response;

import fr.ece.simulation.decision.entities.DecisionStatus;
import java.time.Instant;
import java.util.UUID;
import tools.jackson.databind.JsonNode;

public record DecisionResponse(
    UUID id,
    UUID simulationId,
    UUID proposalId,
    JsonNode command,
    int applyOnDay,
    DecisionStatus status,
    Instant createdAt) {}
