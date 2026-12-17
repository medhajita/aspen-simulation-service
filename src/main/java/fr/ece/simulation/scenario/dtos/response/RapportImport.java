package fr.ece.simulation.scenario.dtos.response;

import java.util.List;

/**
 * Rapport d'import PMS : éléments rejetés, hypothèses à confirmer (unités, rôles), valeurs par
 * défaut à valider avant publication.
 */
public record RapportImport(List<String> rejets, List<String> hypotheses, List<String> defauts) {}
