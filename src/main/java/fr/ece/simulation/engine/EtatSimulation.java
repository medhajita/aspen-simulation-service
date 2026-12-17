package fr.ece.simulation.engine;

import java.util.List;

/**
 * État complet d'une simulation à la fin d'un jour (enregistré dans {@code simulation_days}).
 *
 * <p>{@code jour} est le dernier jour calculé (0 avant le premier jour). Les efforts restants sont
 * en demi-journées, les montants en euros entiers, qualité et satisfaction sur 100. {@code
 * evenements} contient les aléas révélés pendant ce jour. {@code score} est nul tant que la
 * simulation n'est pas terminée.
 */
public record EtatSimulation(
    int jour,
    int echeance,
    long cout,
    int qualite,
    int satisfaction,
    List<EtatTache> taches,
    List<EtatPersonne> personnes,
    List<Renfort> renforts,
    List<Evenement> evenements,
    boolean termine,
    Score score) {

  public EtatSimulation {
    taches = List.copyOf(taches);
    personnes = List.copyOf(personnes);
    renforts = List.copyOf(renforts);
    evenements = List.copyOf(evenements);
  }

  /** {@code jourFin} vaut 0 tant que la tâche n'est pas terminée. */
  public record EtatTache(String id, int resteDemiJours, int pasAvantJour, int jourFin) {
    public boolean terminee() {
      return resteDemiJours == 0;
    }
  }

  /** {@code tacheId} est nul si la personne n'est pas affectée. */
  public record EtatPersonne(String id, String tacheId, int fatigue, int absentJusquAuJour) {}

  /** Renfort externe actif jusqu'au jour {@code dernierJour} inclus. */
  public record Renfort(String tacheId, int dernierJour) {}

  /** Aléa révélé : type, cible (personne ou tâche, nul pour un surcoût) et valeur. */
  public record Evenement(String type, String cible, int valeur) {}

  public record Score(int delai, int budget, int qualite, int satisfaction, int total) {}
}
