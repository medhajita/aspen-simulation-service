/**
 * Moteur de simulation, en Java pur : aucune dépendance Spring, aucun accès base de données.
 *
 * <p>Signature de référence (implémentée à l'étape 3) : {@code EtatSimulation
 * avancerUnJour(EtatSimulation etat, ContenuScenario scenario, List<Decision> decisions, long
 * graine)}, plus {@code decisionsPossibles(etat)} en lecture seule. Les aléas utilisent un PRNG
 * propre au projet (SplitMix64), jamais {@code java.util.Random}.
 */
package fr.ece.simulation.engine;
