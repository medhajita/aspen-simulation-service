package fr.ece.security;

import static org.assertj.core.api.Assertions.assertThat;

import java.util.List;
import java.util.Map;
import org.junit.jupiter.api.Test;

class PolitiqueAccesTest {

  private final PolitiqueAcces politique =
      new PolitiqueAcces(
          new ReglesProperties(
              null,
              Map.of(
                  "etudiant", List.of("simulation.start"),
                  "enseignant", List.of("scenario.publish"))));

  @Test
  void le_role_qui_a_la_permission_dans_sa_classe_est_autorise() {
    assertThat(
            politique.autorise(
                List.of("etudiant"), "classe-1", "simulation.start", "ORGANIZATION", "classe-1"))
        .isTrue();
  }

  @Test
  void une_permission_d_un_autre_role_est_refusee() {
    assertThat(
            politique.autorise(
                List.of("etudiant"), "classe-1", "scenario.publish", "ORGANIZATION", "classe-1"))
        .isFalse();
  }

  @Test
  void une_autre_classe_est_refusee() {
    assertThat(
            politique.autorise(
                List.of("enseignant"), "classe-1", "scenario.publish", "ORGANIZATION", "classe-2"))
        .isFalse();
  }

  @Test
  void une_portee_inconnue_ou_un_role_inconnu_est_refuse() {
    assertThat(
            politique.autorise(
                List.of("enseignant"), "classe-1", "scenario.publish", "GLOBAL", "classe-1"))
        .isFalse();
    assertThat(
            politique.autorise(
                List.of("inconnu"), "classe-1", "scenario.publish", "ORGANIZATION", "classe-1"))
        .isFalse();
  }
}
