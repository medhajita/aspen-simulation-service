package fr.ece.simulation.simulation.dtos.response;

import fr.ece.simulation.simulation.entities.SimulationStatus;
import java.time.Instant;
import java.util.UUID;

/** Résumé d'une simulation de l'utilisateur, pour reprendre sa progression. */
public record SimulationResumeResponse(
    UUID id,
    UUID scenarioId,
    String scenarioTitle,
    SimulationStatus status,
    int currentDay,
    Instant createdAt) {}
