package fr.ece.simulation.simulation.dtos.response;

/** Résultat du rejeu : {@code premierJourDifferent} est nul si tout est identique. */
public record RejeuResponse(boolean identique, int joursVerifies, Integer premierJourDifferent) {}
