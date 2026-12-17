package fr.ece.simulation.engine;

import java.util.List;
import java.util.Objects;
import java.util.Optional;

/**
 * Contenu immuable d'une version de scénario, tel que le moteur le lit (CLAUDE.md §7).
 *
 * <p>Unités : durées et efforts en jours ouvrés, montants en euros entiers, probabilités en pour
 * cent par jour. Aucun nombre à virgule, pour que le rejeu soit exact.
 */
public record ContenuScenario(
    Metadonnees metadonnees,
    Calendrier calendrier,
    List<Tache> taches,
    List<Personne> personnes,
    List<Affectation> affectationsInitiales,
    List<Alea> aleas,
    List<ModeleDecision> modelesDecision,
    Notation notation) {

  public ContenuScenario {
    Objects.requireNonNull(metadonnees, "metadonnees");
    Objects.requireNonNull(calendrier, "calendrier");
    Objects.requireNonNull(notation, "notation");
    taches = liste(taches, "taches");
    personnes = liste(personnes, "personnes");
    affectationsInitiales = liste(affectationsInitiales, "affectationsInitiales");
    aleas = liste(aleas, "aleas");
    modelesDecision = liste(modelesDecision, "modelesDecision");
  }

  private static <T> List<T> liste(List<T> valeurs, String nom) {
    Objects.requireNonNull(valeurs, nom + " est obligatoire");
    if (valeurs.stream().anyMatch(Objects::isNull)) {
      throw new IllegalArgumentException(nom + " contient un élément vide");
    }
    return List.copyOf(valeurs);
  }

  public Optional<Tache> tache(String id) {
    return taches.stream().filter(t -> t.id().equals(id)).findFirst();
  }

  public Optional<Personne> personne(String id) {
    return personnes.stream().filter(p -> p.id().equals(id)).findFirst();
  }

  /** Premier modèle du type demandé ; vide si le scénario ne propose pas ce type. */
  public Optional<ModeleDecision> modele(Decision.Type type) {
    return modelesDecision.stream().filter(m -> m.type() == type).findFirst();
  }

  public record Metadonnees(String titre, String objectif, long budget) {
    public Metadonnees {
      if (budget <= 0) {
        throw new IllegalArgumentException("le budget doit être positif");
      }
    }
  }

  /** Durée prévue du projet, en jours ouvrés. Un jour de simulation est un jour ouvré. */
  public record Calendrier(int duree) {
    public Calendrier {
      if (duree <= 0) {
        throw new IllegalArgumentException("la durée doit être positive");
      }
    }
  }

  /** Dépendances de type fin puis début uniquement. */
  public record Tache(
      String id, String nom, int effort, String roleRequis, List<String> dependances) {
    public Tache {
      Objects.requireNonNull(id, "id");
      Objects.requireNonNull(roleRequis, "roleRequis");
      if (effort <= 0) {
        throw new IllegalArgumentException("l'effort doit être positif : " + id);
      }
      dependances = dependances == null ? List.of() : List.copyOf(dependances);
    }
  }

  public record Personne(String id, String nom, String role, long coutParJour) {
    public Personne {
      Objects.requireNonNull(id, "id");
      Objects.requireNonNull(role, "role");
      if (coutParJour < 0) {
        throw new IllegalArgumentException("le coût par jour ne peut pas être négatif : " + id);
      }
    }
  }

  public record Affectation(String personneId, String tacheId) {
    public Affectation {
      Objects.requireNonNull(personneId, "personneId");
      Objects.requireNonNull(tacheId, "tacheId");
    }
  }

  public enum TypeAlea {
    /** Une personne présente, tirée au sort, est absente {@code valeur} jours. */
    ABSENCE,
    /** Une tâche non terminée, tirée au sort, prend {@code valeur} jours d'effort en plus. */
    RETARD,
    /** Coût imprévu de {@code valeur} euros. */
    SURCOUT
  }

  /** Aléa tiré chaque jour avec la probabilité donnée (pour cent). */
  public record Alea(String id, TypeAlea type, int probabilite, int valeur) {
    public Alea {
      Objects.requireNonNull(type, "type");
      if (probabilite < 0 || probabilite > 100) {
        throw new IllegalArgumentException("la probabilité doit être entre 0 et 100 : " + id);
      }
      if (valeur <= 0) {
        throw new IllegalArgumentException("la valeur doit être positive : " + id);
      }
    }
  }

  /**
   * Disponibilité, coût et effets d'un type de décision. Les baisses sont en points sur 100. La
   * décision n'apparaît qu'à partir du jour {@code disponibleAPartirDuJour}.
   */
  public record ModeleDecision(
      Decision.Type type,
      long cout,
      int baisseQualite,
      int baisseSatisfaction,
      int disponibleAPartirDuJour) {
    public ModeleDecision {
      Objects.requireNonNull(type, "type");
      if (cout < 0 || baisseQualite < 0 || baisseSatisfaction < 0) {
        throw new IllegalArgumentException("coût et baisses ne peuvent pas être négatifs");
      }
    }
  }

  /** Poids de la note sur 100 (CLAUDE.md §5 : délai 40, budget 25, qualité 20, satisfaction 15). */
  public record Notation(int delai, int budget, int qualite, int satisfaction) {
    public Notation {
      if (delai + budget + qualite + satisfaction != 100) {
        throw new IllegalArgumentException("la somme des poids doit faire 100");
      }
    }
  }
}
