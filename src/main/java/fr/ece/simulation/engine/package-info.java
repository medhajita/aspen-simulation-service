/**
 * Moteur de simulation, en Java pur : aucune dépendance Spring, aucun accès base de données.
 *
 * <p>Point d'entrée : {@link fr.ece.simulation.engine.Moteur}. Les aléas utilisent un PRNG propre
 * au projet ({@link fr.ece.simulation.engine.SplitMix64}), jamais {@code java.util.Random}.
 */
package fr.ece.simulation.engine;
