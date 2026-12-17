package fr.ece.simulation.scenario.services;

import java.util.List;

/**
 * Projet tel que le PMS le fournit (CLAUDE.md §11). Les unités de durée et de coût ne sont pas
 * connues : on suppose des jours et un coût par jour, confirmés par l'enseignant.
 */
public record ProjetPms(
    String id,
    String nom,
    Long budget,
    List<WorkItem> workItems,
    List<Dependance> dependances,
    List<Ressource> ressources,
    List<Affectation> affectations) {

  public ProjetPms {
    workItems = List.copyOf(workItems);
    dependances = List.copyOf(dependances);
    ressources = List.copyOf(ressources);
    affectations = List.copyOf(affectations);
  }

  /** {@code parentId} nul pour un élément racine ; {@code duree} dans l'unité du PMS. */
  public record WorkItem(String id, String nom, String parentId, double duree) {}

  /** {@code type} : FS (fin-début), SS, FF ou SF ; {@code decalage} dans l'unité du PMS. */
  public record Dependance(
      String predecesseurId, String successeurId, String type, double decalage) {}

  /** {@code type} : HUMAN, MATERIAL, ... ; {@code cout} dans l'unité du PMS. */
  public record Ressource(String id, String nom, String type, double cout) {}

  public record Affectation(String ressourceId, String workItemId) {}

  /** Résumé pour la liste des projets. */
  public record Resume(String id, String nom) {}
}
