package fr.ece.simulation.engine;

import fr.ece.simulation.engine.ContenuScenario.Affectation;
import fr.ece.simulation.engine.ContenuScenario.ModeleDecision;
import fr.ece.simulation.engine.ContenuScenario.Personne;
import fr.ece.simulation.engine.ContenuScenario.Tache;
import fr.ece.simulation.engine.EtatSimulation.EtatPersonne;
import fr.ece.simulation.engine.EtatSimulation.EtatTache;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;

/**
 * Moteur de simulation (CLAUDE.md §4 et §5). Fonctions pures : même version, même graine et mêmes
 * décisions donnent le même résultat.
 */
public final class Moteur {

  /** Enregistrée sur chaque simulation. À changer dès qu'une règle de calcul change. */
  public static final String VERSION = "1.0.0";

  private Moteur() {}

  /** État du jour 0 : rien n'a avancé, affectations initiales du scénario. */
  public static EtatSimulation etatInitial(ContenuScenario scenario) {
    Map<String, String> affectations = new LinkedHashMap<>();
    for (Affectation a : scenario.affectationsInitiales()) {
      Personne p =
          scenario
              .personne(a.personneId())
              .orElseThrow(() -> new IllegalArgumentException("personne inconnue : " + a));
      Tache t =
          scenario
              .tache(a.tacheId())
              .orElseThrow(() -> new IllegalArgumentException("tâche inconnue : " + a));
      if (!p.role().equals(t.roleRequis())) {
        throw new IllegalArgumentException("rôle incompatible pour l'affectation : " + a);
      }
      affectations.put(a.personneId(), a.tacheId());
    }
    List<EtatTache> taches =
        scenario.taches().stream().map(t -> new EtatTache(t.id(), t.effort() * 2, 1, 0)).toList();
    List<EtatPersonne> personnes =
        scenario.personnes().stream()
            .map(p -> new EtatPersonne(p.id(), affectations.get(p.id()), 0, 0))
            .toList();
    return new EtatSimulation(
        0,
        scenario.calendrier().duree(),
        0,
        100,
        100,
        taches,
        personnes,
        List.of(),
        List.of(),
        false,
        null);
  }

  /**
   * Calcule le jour suivant, toujours dans le même ordre (CLAUDE.md §5).
   *
   * @param decisions décisions confirmées qui s'appliquent ce jour-là, dans l'ordre de confirmation
   * @param graine graine de la simulation ; le flux du jour en est dérivé
   * @throws DecisionInvalideException si une décision n'est plus valide
   * @throws IllegalStateException si la simulation est déjà terminée
   */
  public static EtatSimulation avancerUnJour(
      EtatSimulation etat, ContenuScenario scenario, List<Decision> decisions, long graine) {
    Objects.requireNonNull(etat, "etat");
    Objects.requireNonNull(decisions, "decisions");
    if (etat.termine()) {
      throw new IllegalStateException("la simulation est terminée");
    }
    Calcul calcul = new Calcul(etat, scenario);
    decisions.forEach(calcul::appliquer); // 1. décisions confirmées
    calcul.tirerAleas(SplitMix64.pourLeJour(graine, calcul.jour)); // 2. aléas
    List<Calcul.Equipe> equipes = calcul.equipes(); // 3. qui peut travailler
    calcul.avancer(equipes); // 4. avancement des tâches
    calcul.payer(); // 5. coûts
    calcul.mettreAJourIndicateurs(); // 6. indicateurs
    return calcul.etatDuJour(); // 7. fin, 8. état du jour
  }

  /** Raison du refus si la décision ne peut pas s'appliquer le jour suivant {@code etat}. */
  public static Optional<String> valider(
      EtatSimulation etat, ContenuScenario scenario, Decision decision) {
    return new Calcul(etat, scenario).verifier(decision);
  }

  /**
   * Décisions applicables le jour suivant, générées à partir des modèles du scénario (lecture
   * seule).
   *
   * <p>Écart signalé avec CLAUDE.md §4 ({@code decisionsPossibles(etat)}) : les modèles de décision
   * sont dans le scénario, qui doit donc être passé.
   */
  public static List<Decision> decisionsPossibles(EtatSimulation etat, ContenuScenario scenario) {
    if (etat.termine()) {
      return List.of();
    }
    Calcul calcul = new Calcul(etat, scenario);
    List<Decision> candidates = new ArrayList<>();
    scenario.modelesDecision().stream()
        .map(ModeleDecision::type)
        .distinct()
        .forEach(type -> candidates.addAll(candidates(type, scenario)));
    return candidates.stream().filter(d -> calcul.verifier(d).isEmpty()).toList();
  }

  private static List<Decision> candidates(Decision.Type type, ContenuScenario scenario) {
    List<Tache> taches = scenario.taches();
    return switch (type) {
      case AFFECTER_PERSONNE ->
          scenario.personnes().stream()
              .flatMap(p ->
                  taches.stream()
                      .map(t -> (Decision) new Decision.AffecterPersonne(p.id(), t.id())))
              .toList();
      case AJOUTER_RENFORT ->
          taches.stream().map(t -> (Decision) new Decision.AjouterRenfort(t.id())).toList();
      case DECALER_TACHE ->
          taches.stream().map(t -> (Decision) new Decision.DecalerTache(t.id(), 1)).toList();
      case REDUIRE_PERIMETRE ->
          taches.stream().map(t -> (Decision) new Decision.ReduirePerimetre(t.id())).toList();
      case HEURES_SUPPLEMENTAIRES ->
          taches.stream().map(t -> (Decision) new Decision.HeuresSupplementaires(t.id())).toList();
      case DEMANDER_PROLONGATION -> List.of(new Decision.DemanderProlongation());
    };
  }
}
