package fr.ece.simulation.ai.services;

import java.util.List;

/**
 * Ce que l'IA a le droit de connaître : description lisible de l'état du jour, identifiants des
 * tâches et des personnes, types de décision disponibles. Jamais la graine ni les aléas à venir.
 */
public record ContexteIA(
    String description, List<String> taches, List<String> personnes, List<String> types) {}
