package fr.ece.simulation.simulation.dtos.request;

import java.util.UUID;

/** {@code seed} est facultatif : tirée au hasard si absente. */
public record DemarrerSimulationRequest(UUID scenarioId, Long seed) {}
