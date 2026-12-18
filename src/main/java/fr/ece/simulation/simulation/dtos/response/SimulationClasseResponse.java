package fr.ece.simulation.simulation.dtos.response;

import fr.ece.simulation.engine.EtatSimulation;
import fr.ece.simulation.simulation.entities.SimulationStatus;
import java.time.Instant;
import java.util.UUID;

/** Une simulation d'un étudiant de la classe, vue par l'enseignant (score si terminée). */
public record SimulationClasseResponse(
    UUID id,
    UUID scenarioId,
    String studentId,
    String scenarioTitle,
    SimulationStatus status,
    int currentDay,
    EtatSimulation.Score score,
    Instant createdAt) {}
