package fr.ece.simulation.scenario.dtos.request;

import fr.ece.simulation.engine.ContenuScenario;

/**
 * Modification : champs facultatifs. Un nouveau contenu remplace le brouillon, ou crée une nouvelle
 * version si la dernière est publiée.
 */
public record ModifierScenarioRequest(String title, ContenuScenario content) {}
