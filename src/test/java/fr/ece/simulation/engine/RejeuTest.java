package fr.ece.simulation.engine;

import static org.assertj.core.api.Assertions.assertThat;

import fr.ece.simulation.engine.Decision.AjouterRenfort;
import fr.ece.simulation.engine.Decision.DemanderProlongation;
import fr.ece.simulation.engine.Decision.HeuresSupplementaires;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.LongStream;
import org.junit.jupiter.api.Test;

/**
 * Test de rejeu (CLAUDE.md §13, le plus important) : même scénario, même graine et mêmes décisions
 * donnent le même résultat.
 */
class RejeuTest {

  private static final long GRAINE = 20_261_216L;

  /** Décisions confirmées, par jour d'application. */
  private static final Map<Integer, List<Decision>> DECISIONS =
      Map.of(
          2, List.of(new HeuresSupplementaires("A")),
          3, List.of(new AjouterRenfort("B")),
          5, List.of(new DemanderProlongation()));

  private final ContenuScenario scenario = Scenarios.exemple();

  /** Tous les états, du jour 0 à la fin. */
  private List<EtatSimulation> jouer(EtatSimulation depart, long graine) {
    List<EtatSimulation> etats = new ArrayList<>(List.of(depart));
    EtatSimulation etat = depart;
    while (!etat.termine()) {
      List<Decision> duJour = DECISIONS.getOrDefault(etat.jour() + 1, List.of());
      etat = Moteur.avancerUnJour(etat, scenario, duJour, graine);
      etats.add(etat);
    }
    return etats;
  }

  @Test
  void meme_graine_memes_decisions_meme_resultat_jour_par_jour() {
    List<EtatSimulation> premier = jouer(Moteur.etatInitial(scenario), GRAINE);
    List<EtatSimulation> second = jouer(Moteur.etatInitial(scenario), GRAINE);
    assertThat(second).isEqualTo(premier);
  }

  @Test
  void reprendre_depuis_un_jour_enregistre_donne_la_meme_suite() {
    List<EtatSimulation> complet = jouer(Moteur.etatInitial(scenario), GRAINE);
    List<EtatSimulation> reprise = jouer(complet.get(4), GRAINE);
    assertThat(reprise).isEqualTo(complet.subList(4, complet.size()));
  }

  @Test
  void la_graine_change_les_aleas() {
    EtatSimulation reference = dernier(jouer(Moteur.etatInitial(scenario), GRAINE));
    boolean auMoinsUneDifference =
        LongStream.rangeClosed(1, 10)
            .mapToObj(g -> dernier(jouer(Moteur.etatInitial(scenario), g)))
            .anyMatch(fin -> !fin.equals(reference));
    assertThat(auMoinsUneDifference).isTrue();
  }

  /**
   * Résultat figé pour la version {@value Moteur#VERSION}. S'il change, une règle de calcul a
   * changé : changer aussi {@link Moteur#VERSION}.
   */
  @Test
  void resultat_fige_pour_la_version_du_moteur() {
    assertThat(Moteur.VERSION).isEqualTo("1.0.0");
    List<EtatSimulation> etats = jouer(Moteur.etatInitial(scenario), GRAINE);
    EtatSimulation fin = dernier(etats);
    String resume =
        "jour="
            + fin.jour()
            + " cout="
            + fin.cout()
            + " evenements="
            + etats.stream().mapToInt(e -> e.evenements().size()).sum()
            + " score="
            + fin.score();
    assertThat(resume)
        .isEqualTo(
            "jour=7 cout=10650 evenements=3 score=Score[delai=40, budget=25, qualite=20,"
                + " satisfaction=13, total=98]");
  }

  private static EtatSimulation dernier(List<EtatSimulation> etats) {
    return etats.getLast();
  }
}
