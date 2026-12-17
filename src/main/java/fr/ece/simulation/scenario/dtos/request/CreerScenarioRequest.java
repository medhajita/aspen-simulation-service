package fr.ece.simulation.scenario.dtos.request;

import fr.ece.simulation.engine.ContenuScenario;

/** Création manuelle : titre et contenu complet du scénario. */
public record CreerScenarioRequest(String title, ContenuScenario content) {}
