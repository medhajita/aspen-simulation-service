package fr.ece.simulation.ai.dtos.response;

import fr.ece.simulation.ai.entities.AiJobStatus;
import java.time.Instant;
import java.util.UUID;
import tools.jackson.databind.JsonNode;

/**
 * État d'une interprétation. {@code result} contient {@code proposal} si le job a réussi, sinon
 * {@code error} avec un code HTTP (422 commande invalide ou incomprise, 409, 503 IA indisponible).
 */
public record JobResponse(
    UUID id,
    UUID simulationId,
    AiJobStatus status,
    JsonNode result,
    int attempts,
    Instant createdAt) {}
