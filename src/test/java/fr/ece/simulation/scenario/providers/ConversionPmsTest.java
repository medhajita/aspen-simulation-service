package fr.ece.simulation.scenario.providers;

import static org.assertj.core.api.Assertions.assertThat;

import fr.ece.simulation.engine.ContenuScenario;
import fr.ece.simulation.engine.ContenuScenario.Tache;
import fr.ece.simulation.engine.EtatSimulation;
import fr.ece.simulation.engine.Moteur;
import fr.ece.simulation.scenario.services.ConversionPms;
import fr.ece.simulation.scenario.services.ValidateurScenario;
import java.util.List;
import org.junit.jupiter.api.Test;

/** Règles d'import PMS (CLAUDE.md §11) sur le projet de démonstration. */
class ConversionPmsTest {

  private final ConversionPms.Resultat resultat =
      new ConversionPms().convertir(ProjetsDeDemonstration.APPLICATION_MOBILE);
  private final ContenuScenario contenu = resultat.contenu();

  private Tache tache(String id) {
    return contenu.tache(id).orElseThrow();
  }

  @Test
  void uniquement_les_elements_feuilles() {
    assertThat(contenu.taches())
        .extracting(Tache::id)
        .containsExactly("wi-1", "wi-2", "wi-3", "wi-4", "wi-5");
    assertThat(resultat.rapport().rejets()).anyMatch(r -> r.contains("lot-1"));
  }

  @Test
  void uniquement_les_dependances_fin_debut_sans_decalage() {
    assertThat(tache("wi-3").dependances()).containsExactlyInAnyOrder("wi-1", "wi-2");
    assertThat(tache("wi-4").dependances()).containsExactly("wi-3");
    assertThat(tache("wi-5").dependances()).as("décalage de 2").isEmpty();
    assertThat(tache("wi-2").dependances()).as("dépendance SS").isEmpty();
    assertThat(resultat.rapport().rejets())
        .anyMatch(r -> r.contains("SS"))
        .anyMatch(r -> r.contains("décalage"))
        .anyMatch(r -> r.contains("hors éléments feuilles"));
  }

  @Test
  void uniquement_les_ressources_humaines_au_role_polyvalent() {
    assertThat(contenu.personnes()).hasSize(3).allMatch(p -> p.role().equals("POLYVALENT"));
    assertThat(contenu.taches()).allMatch(t -> t.roleRequis().equals("POLYVALENT"));
    assertThat(resultat.rapport().rejets()).anyMatch(r -> r.contains("MATERIAL"));
    assertThat(contenu.affectationsInitiales()).hasSize(3);
  }

  @Test
  void unites_supposees_et_valeurs_par_defaut_signalees() {
    assertThat(tache("wi-2").effort()).isEqualTo(3);
    assertThat(contenu.calendrier().duree()).as("chemin critique").isEqualTo(12);
    assertThat(contenu.metadonnees().budget()).isEqualTo(30_000);
    assertThat(resultat.rapport().hypotheses())
        .anyMatch(h -> h.contains("jours"))
        .anyMatch(h -> h.contains("arrondie"));
    assertThat(resultat.rapport().defauts()).hasSize(3);
  }

  @Test
  void le_scenario_importe_est_valide_et_jouable_jusqu_au_bout() {
    assertThat(new ValidateurScenario().verifier(contenu)).isEmpty();
    EtatSimulation etat = Moteur.etatInitial(contenu);
    while (!etat.termine()) {
      etat = Moteur.avancerUnJour(etat, contenu, List.of(), 7);
    }
    assertThat(etat.score()).isNotNull();
  }
}
