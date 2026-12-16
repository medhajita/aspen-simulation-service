package fr.ece.simulation.engine;

import java.util.Objects;

/**
 * Les six commandes du moteur (CLAUDE.md §5). Types fixes : le scénario choisit seulement lesquels
 * sont disponibles, avec leurs coûts et effets ({@link ContenuScenario.ModeleDecision}).
 *
 * <p>Une commande ne porte jamais de coût : le moteur le lit dans le scénario.
 */
public sealed interface Decision {

  Type type();

  enum Type {
    AFFECTER_PERSONNE,
    AJOUTER_RENFORT,
    DECALER_TACHE,
    REDUIRE_PERIMETRE,
    HEURES_SUPPLEMENTAIRES,
    DEMANDER_PROLONGATION
  }

  /** Affecte une personne à une tâche, jusqu'à nouvelle affectation. */
  record AffecterPersonne(String personneId, String tacheId) implements Decision {
    public AffecterPersonne {
      Objects.requireNonNull(personneId, "personneId");
      Objects.requireNonNull(tacheId, "tacheId");
    }

    @Override
    public Type type() {
      return Type.AFFECTER_PERSONNE;
    }
  }

  /** Renfort externe : une personne de plus sur la tâche pendant 3 jours. */
  record AjouterRenfort(String tacheId) implements Decision {
    public AjouterRenfort {
      Objects.requireNonNull(tacheId, "tacheId");
    }

    @Override
    public Type type() {
      return Type.AJOUTER_RENFORT;
    }
  }

  /** La tâche ne peut pas avancer avant {@code jours} jours. */
  record DecalerTache(String tacheId, int jours) implements Decision {
    public DecalerTache {
      Objects.requireNonNull(tacheId, "tacheId");
    }

    @Override
    public Type type() {
      return Type.DECALER_TACHE;
    }
  }

  /** Tâche plus courte d'un jour, qualité en baisse. */
  record ReduirePerimetre(String tacheId) implements Decision {
    public ReduirePerimetre {
      Objects.requireNonNull(tacheId, "tacheId");
    }

    @Override
    public Type type() {
      return Type.REDUIRE_PERIMETRE;
    }
  }

  /** Tâche accélérée pour la journée, fatigue pour les personnes affectées. */
  record HeuresSupplementaires(String tacheId) implements Decision {
    public HeuresSupplementaires {
      Objects.requireNonNull(tacheId, "tacheId");
    }

    @Override
    public Type type() {
      return Type.HEURES_SUPPLEMENTAIRES;
    }
  }

  /** Deux jours de délai en plus, satisfaction en baisse. */
  record DemanderProlongation() implements Decision {
    @Override
    public Type type() {
      return Type.DEMANDER_PROLONGATION;
    }
  }
}
