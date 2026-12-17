package fr.ece.simulation.ai.dtos.request;

import java.util.UUID;

/** Texte libre de l'étudiant, 500 caractères au plus. */
public record InterpretationRequest(UUID simulationId, String text) {}
