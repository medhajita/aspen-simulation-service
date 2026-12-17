package fr.ece.simulation.simulation.services;

import fr.ece.simulation.engine.EtatSimulation;
import java.util.List;
import java.util.UUID;

/**
 * Charge des événements Outbox {@code SIMULATION_STARTED} et {@code SIMULATION_DAY_ADVANCED} :
 * résumé du jour, suffisant pour reconstruire les vues MongoDB. Jamais la graine.
 */
public record EvenementSimulation(
    UUID simulationId,
    String organizationId,
    String studentId,
    UUID scenarioId,
    UUID scenarioVersionId,
    long stateVersion,
    int day,
    String status,
    long cout,
    long budget,
    int qualite,
    int satisfaction,
    int echeance,
    int avancementPourcent,
    List<EtatSimulation.Evenement> evenements,
    EtatSimulation.Score score) {

  public static final String AGREGAT = "SIMULATION";
  public static final String DEMARREE = "SIMULATION_STARTED";
  public static final String JOUR_AVANCE = "SIMULATION_DAY_ADVANCED";
}
