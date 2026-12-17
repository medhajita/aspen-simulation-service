package fr.ece.simulation.ai.dtos.response;

import java.util.UUID;

/** Réponse 202 : le frontend interroge le job toutes les 2 secondes. */
public record JobAccepteResponse(UUID jobId) {}
