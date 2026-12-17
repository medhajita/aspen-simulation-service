package fr.ece.simulation.engine;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import fr.ece.simulation.engine.ContenuScenario.Alea;
import fr.ece.simulation.engine.ContenuScenario.ModeleDecision;
import fr.ece.simulation.engine.ContenuScenario.TypeAlea;
import fr.ece.simulation.engine.Decision.AffecterPersonne;
import fr.ece.simulation.engine.Decision.AjouterRenfort;
import fr.ece.simulation.engine.Decision.DecalerTache;
import fr.ece.simulation.engine.Decision.DemanderProlongation;
import fr.ece.simulation.engine.Decision.HeuresSupplementaires;
import fr.ece.simulation.engine.Decision.ReduirePerimetre;
import fr.ece.simulation.engine.EtatSimulation.EtatPersonne;
import fr.ece.simulation.engine.EtatSimulation.EtatTache;
import java.util.List;
import org.junit.jupiter.api.Test;

/** Règles du moteur (CLAUDE.md §5), sur le scénario d'exemple sans aléa. */
class MoteurTest {

  private static final long GRAINE = 42;
  private static final long PAIE_QUOTIDIENNE = 300 + 350 + 350 + 300;

  private final ContenuScenario scenario = Scenarios.sansAleas();

  private EtatSimulation jour(EtatSimulation etat, Decision... decisions) {
    return Moteur.avancerUnJour(etat, scenario, List.of(decisions), GRAINE);
  }

  private EtatSimulation jours(int n) {
    EtatSimulation etat = Moteur.etatInitial(scenario);
    for (int i = 0; i < n; i++) {
      etat = jour(etat);
    }
    return etat;
  }

  private static EtatTache tache(EtatSimulation etat, String id) {
    return etat.taches().stream().filter(t -> t.id().equals(id)).findFirst().orElseThrow();
  }

  private static EtatPersonne personne(EtatSimulation etat, String id) {
    return etat.personnes().stream().filter(p -> p.id().equals(id)).findFirst().orElseThrow();
  }

  @Test
  void etat_initial() {
    EtatSimulation etat = Moteur.etatInitial(scenario);
    assertThat(etat.jour()).isZero();
    assertThat(etat.echeance()).isEqualTo(10);
    assertThat(tache(etat, "B").resteDemiJours()).isEqualTo(8);
    assertThat(personne(etat, "bob").tacheId()).isEqualTo("B");
    assertThat(etat.termine()).isFalse();
  }

  @Test
  void une_personne_avance_d_un_jour_et_toute_personne_affectee_est_payee() {
    EtatSimulation etat = jours(1);
    assertThat(tache(etat, "A").resteDemiJours()).isEqualTo(2);
    assertThat(etat.cout()).isEqualTo(PAIE_QUOTIDIENNE);
  }

  @Test
  void dependances_strictes_fin_puis_debut() {
    EtatSimulation j2 = jours(2);
    assertThat(tache(j2, "A").jourFin()).isEqualTo(2);
    assertThat(tache(j2, "B").resteDemiJours()).as("B attend la fin de A").isEqualTo(8);
    assertThat(tache(jour(j2), "B").resteDemiJours()).isEqualTo(6);
  }

  @Test
  void une_deuxieme_personne_ne_donne_que_un_demi_jour() {
    EtatSimulation j3 = jour(jours(2), new AffecterPersonne("chloe", "B"));
    assertThat(tache(j3, "B").resteDemiJours()).isEqualTo(8 - 3);
    assertThat(tache(j3, "D").resteDemiJours()).as("chloé a quitté D").isEqualTo(4);
  }

  @Test
  void le_role_doit_correspondre() {
    EtatSimulation etat = Moteur.etatInitial(scenario);
    Decision mauvaisRole = new AffecterPersonne("alice", "B");
    assertThat(Moteur.valider(etat, scenario, mauvaisRole)).isPresent();
    assertThatThrownBy(() -> jour(etat, mauvaisRole)).isInstanceOf(DecisionInvalideException.class);
  }

  @Test
  void une_personne_absente_est_payee_et_n_avance_pas() {
    ContenuScenario absenceCertaine =
        Scenarios.exemple(
            List.of(new Alea("absence", TypeAlea.ABSENCE, 100, 1)), Scenarios.TOUS_LES_MODELES);
    EtatSimulation initial = Moteur.etatInitial(absenceCertaine);
    EtatSimulation etat = Moteur.avancerUnJour(initial, absenceCertaine, List.of(), 1);
    assertThat(etat.evenements()).hasSize(1);
    String tache = personne(etat, etat.evenements().getFirst().cible()).tacheId();
    assertThat(tache(etat, tache).resteDemiJours())
        .isEqualTo(tache(initial, tache).resteDemiJours());
    assertThat(etat.cout()).isEqualTo(PAIE_QUOTIDIENNE);
  }

  @Test
  void renfort_pendant_trois_jours_au_cout_du_scenario() {
    EtatSimulation j1 = jour(Moteur.etatInitial(scenario), new AjouterRenfort("A"));
    assertThat(tache(j1, "A").resteDemiJours()).isEqualTo(4 - 3);
    assertThat(j1.cout()).isEqualTo(900 + PAIE_QUOTIDIENNE);
    assertThat(j1.renforts()).hasSize(1);
    EtatSimulation j3 = jour(jour(j1));
    assertThat(j3.renforts()).isEmpty();
  }

  @Test
  void heures_supplementaires_accelerent_et_fatiguent() {
    EtatSimulation j1 = jour(Moteur.etatInitial(scenario), new HeuresSupplementaires("A"));
    assertThat(tache(j1, "A").resteDemiJours()).isEqualTo(4 - 3);
    assertThat(personne(j1, "alice").fatigue()).isEqualTo(1);
    assertThat(j1.cout()).isEqualTo(150 + PAIE_QUOTIDIENNE);
    assertThat(personne(jour(j1), "alice").fatigue()).isZero();
  }

  @Test
  void fatigue_a_trois_donne_un_risque_d_absence_de_moitie() {
    int absences = 0;
    int essais = 400;
    for (long graine = 0; graine < essais; graine++) {
      EtatSimulation etat = jours(2);
      for (int i = 0; i < 3; i++) {
        etat =
            Moteur.avancerUnJour(etat, scenario, List.of(new HeuresSupplementaires("B")), graine);
      }
      assertThat(personne(etat, "bob").fatigue()).isEqualTo(3);
      etat = Moteur.avancerUnJour(etat, scenario, List.of(), graine);
      if (etat.evenements().stream().anyMatch(e -> e.type().equals("ABSENCE_FATIGUE"))) {
        absences++;
      }
    }
    assertThat(absences).isBetween(essais * 35 / 100, essais * 65 / 100);
  }

  @Test
  void reduire_le_perimetre_raccourcit_d_un_jour_et_baisse_la_qualite() {
    EtatSimulation j1 = jour(Moteur.etatInitial(scenario), new ReduirePerimetre("B"));
    assertThat(tache(j1, "B").resteDemiJours()).isEqualTo(6);
    assertThat(j1.qualite()).isEqualTo(90);
  }

  @Test
  void prolongation_de_deux_jours_et_satisfaction_en_baisse() {
    EtatSimulation j1 = jour(Moteur.etatInitial(scenario), new DemanderProlongation());
    assertThat(j1.echeance()).isEqualTo(12);
    assertThat(j1.satisfaction()).isEqualTo(90);
  }

  @Test
  void decaler_une_tache() {
    EtatSimulation j1 = jour(Moteur.etatInitial(scenario), new DecalerTache("D", 3));
    EtatSimulation j3 = jour(jour(j1));
    assertThat(tache(j3, "D").resteDemiJours()).as("D bloquée jusqu'au jour 4").isEqualTo(4);
    assertThat(tache(jour(j3), "D").resteDemiJours()).isEqualTo(2);
  }

  @Test
  void fin_et_score_sur_cent() {
    EtatSimulation etat = Moteur.etatInitial(scenario);
    while (!etat.termine()) {
      etat = jour(etat);
    }
    assertThat(etat.jour()).isEqualTo(8);
    assertThat(etat.cout()).isEqualTo(8 * PAIE_QUOTIDIENNE);
    assertThat(etat.score()).isEqualTo(new EtatSimulation.Score(40, 25, 20, 15, 100));
    EtatSimulation fin = etat;
    assertThatThrownBy(() -> jour(fin)).isInstanceOf(IllegalStateException.class);
  }

  @Test
  void le_retard_est_penalise_en_pourcentage_de_la_duree() {
    EtatSimulation etat = Moteur.etatInitial(scenario);
    etat = jour(etat, new DecalerTache("A", 4)); // A ne démarre qu'au jour 5 : fin au jour 12
    while (!etat.termine()) {
      etat = jour(etat);
    }
    assertThat(etat.jour()).isEqualTo(12);
    assertThat(etat.score().delai()).isEqualTo(40 * (10 - 2) / 10);
  }

  @Test
  void decisions_possibles_selon_les_modeles_du_scenario() {
    EtatSimulation etat = Moteur.etatInitial(scenario);
    List<Decision> possibles = Moteur.decisionsPossibles(etat, scenario);
    assertThat(possibles)
        .contains(new DemanderProlongation(), new AffecterPersonne("chloe", "B"))
        .doesNotContain(new AffecterPersonne("alice", "B"), new AffecterPersonne("bob", "B"));

    ContenuScenario sansRenfort =
        Scenarios.exemple(
            List.of(),
            List.of(new ModeleDecision(Decision.Type.DEMANDER_PROLONGATION, 0, 0, 10, 5)));
    assertThat(Moteur.decisionsPossibles(Moteur.etatInitial(sansRenfort), sansRenfort)).isEmpty();
    assertThatThrownBy(() -> jour(etat, new AjouterRenfort("Z")))
        .isInstanceOf(DecisionInvalideException.class);
  }
}
