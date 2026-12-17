package fr.ece.simulation.scenario.dtos.request;

import fr.ece.simulation.engine.ContenuScenario;

/**
 * Modification : champs facultatifs. Un nouveau contenu remplace le brouillon, ou crée une nouvelle
 * version si la dernière est publiée. {@code defaultsValidated = true} confirme les valeurs par
 * défaut d'un import PMS (aperçu validé par l'enseignant).
 */
public record ModifierScenarioRequest(
    String title, ContenuScenario content, Boolean defaultsValidated) {}
