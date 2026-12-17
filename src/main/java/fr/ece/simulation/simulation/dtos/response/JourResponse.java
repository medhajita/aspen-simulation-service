package fr.ece.simulation.simulation.dtos.response;

import fr.ece.simulation.engine.EtatSimulation;

public record JourResponse(int dayNumber, EtatSimulation state) {}
