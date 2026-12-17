package fr.ece.simulation.decision.dtos.response;

import tools.jackson.databind.JsonNode;

/** Décision possible, avec son coût et ses effets tirés du scénario. */
public record SuggestionResponse(
    JsonNode command, long cout, int baisseQualite, int baisseSatisfaction) {}
