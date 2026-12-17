package fr.ece.simulation.decision.dtos.request;

import tools.jackson.databind.JsonNode;

/**
 * Commande complète renvoyée par le frontend, par exemple {@code
 * {"type":"AFFECTER_PERSONNE","personneId":"bob","tacheId":"B"}}. Le backend la revalide.
 */
public record ProposerRequest(JsonNode command) {}
