package fr.ece.simulation.engine;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import org.junit.jupiter.api.Test;

class SplitMix64Test {

  @Test
  void suit_la_reference_splitmix64() {
    // Valeur de référence de l'algorithme publié (graine 0).
    assertThat(new SplitMix64(0).suivant()).isEqualTo(0xE220A8397B1DCDAFL);
  }

  @Test
  void meme_graine_meme_suite() {
    SplitMix64 a = new SplitMix64(42);
    SplitMix64 b = new SplitMix64(42);
    for (int i = 0; i < 100; i++) {
      assertThat(a.suivant()).isEqualTo(b.suivant());
    }
  }

  @Test
  void chaque_jour_a_son_propre_flux() {
    assertThat(SplitMix64.pourLeJour(42, 1).suivant())
        .isNotEqualTo(SplitMix64.pourLeJour(42, 2).suivant());
    assertThat(SplitMix64.pourLeJour(42, 1).suivant())
        .isEqualTo(SplitMix64.pourLeJour(42, 1).suivant());
  }

  @Test
  void entier_reste_dans_les_bornes() {
    SplitMix64 hasard = new SplitMix64(7);
    int[] compte = new int[4];
    for (int i = 0; i < 4_000; i++) {
      int v = hasard.entier(4);
      assertThat(v).isBetween(0, 3);
      compte[v]++;
    }
    for (int c : compte) {
      assertThat(c).isBetween(850, 1150);
    }
    assertThatThrownBy(() -> hasard.entier(0)).isInstanceOf(IllegalArgumentException.class);
  }
}
