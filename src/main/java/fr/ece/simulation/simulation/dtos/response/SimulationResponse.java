package fr.ece.simulation.simulation.dtos.response;

import fr.ece.simulation.engine.EtatSimulation;
import fr.ece.simulation.simulation.entities.SimulationStatus;
import java.time.Instant;
import java.util.UUID;

/** La graine n'est jamais exposée : elle révélerait les aléas à venir. */
public record SimulationResponse(
    UUID id,
    UUID scenarioVersionId,
    String studentId,
    String engineVersion,
    SimulationStatus status,
    int currentDay,
    long stateVersion,
    Instant createdAt,
    EtatSimulation state) {}
