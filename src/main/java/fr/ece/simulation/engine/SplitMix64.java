package fr.ece.simulation.engine;

/**
 * Générateur pseudo-aléatoire SplitMix64, propre au projet (CLAUDE.md §5). Même graine = même
 * suite, sur toute JVM. Jamais {@code java.util.Random}.
 */
public final class SplitMix64 {

  private static final long GAMMA = 0x9E3779B97F4A7C15L;

  private long etat;

  public SplitMix64(long graine) {
    this.etat = graine;
  }

  /** Flux propre à un jour, dérivé de la graine de la simulation et du numéro du jour. */
  public static SplitMix64 pourLeJour(long graine, int jour) {
    return new SplitMix64(new SplitMix64(graine ^ (jour * GAMMA)).suivant());
  }

  public long suivant() {
    long z = (etat += GAMMA);
    z = (z ^ (z >>> 30)) * 0xBF58476D1CE4E5B9L;
    z = (z ^ (z >>> 27)) * 0x94D049BB133111EBL;
    return z ^ (z >>> 31);
  }

  /** Entier uniforme dans [0, borne), sans biais (rejet). */
  public int entier(int borne) {
    if (borne <= 0) {
      throw new IllegalArgumentException("la borne doit être positive");
    }
    long bits;
    long valeur;
    do {
      bits = suivant() >>> 1;
      valeur = bits % borne;
    } while (bits - valeur + (borne - 1) < 0);
    return (int) valeur;
  }
}
