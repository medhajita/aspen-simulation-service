package fr.ece.simulation.engine;

import static fr.ece.simulation.engine.Decision.Type.AFFECTER_PERSONNE;
import static fr.ece.simulation.engine.Decision.Type.AJOUTER_RENFORT;
import static fr.ece.simulation.engine.Decision.Type.DECALER_TACHE;
import static fr.ece.simulation.engine.Decision.Type.DEMANDER_PROLONGATION;
import static fr.ece.simulation.engine.Decision.Type.HEURES_SUPPLEMENTAIRES;
import static fr.ece.simulation.engine.Decision.Type.REDUIRE_PERIMETRE;

import fr.ece.simulation.engine.ContenuScenario.Affectation;
import fr.ece.simulation.engine.ContenuScenario.Alea;
import fr.ece.simulation.engine.ContenuScenario.Calendrier;
import fr.ece.simulation.engine.ContenuScenario.Metadonnees;
import fr.ece.simulation.engine.ContenuScenario.ModeleDecision;
import fr.ece.simulation.engine.ContenuScenario.Notation;
import fr.ece.simulation.engine.ContenuScenario.Personne;
import fr.ece.simulation.engine.ContenuScenario.Tache;
import fr.ece.simulation.engine.ContenuScenario.TypeAlea;
import java.util.List;

/**
 * Scénario d'exemple : A (analyse, 2 j) puis B (développement, 4 j) puis C (tests, 2 j) ; D
 * (documentation, 2 j) après A. Sans décision ni aléa, le projet finit au jour 8 sur 10 prévus.
 */
final class Scenarios {

  static final List<ModeleDecision> TOUS_LES_MODELES =
      List.of(
          new ModeleDecision(AFFECTER_PERSONNE, 0, 0, 0, 1),
          new ModeleDecision(AJOUTER_RENFORT, 900, 0, 0, 1),
          new ModeleDecision(DECALER_TACHE, 0, 0, 0, 1),
          new ModeleDecision(REDUIRE_PERIMETRE, 0, 10, 0, 1),
          new ModeleDecision(HEURES_SUPPLEMENTAIRES, 150, 0, 0, 1),
          new ModeleDecision(DEMANDER_PROLONGATION, 0, 0, 10, 1));

  static final List<Alea> ALEAS =
      List.of(
          new Alea("absence", TypeAlea.ABSENCE, 15, 2),
          new Alea("retard", TypeAlea.RETARD, 10, 1),
          new Alea("surcout", TypeAlea.SURCOUT, 10, 500));

  private Scenarios() {}

  static ContenuScenario exemple() {
    return exemple(ALEAS, TOUS_LES_MODELES);
  }

  static ContenuScenario sansAleas() {
    return exemple(List.of(), TOUS_LES_MODELES);
  }

  static ContenuScenario exemple(List<Alea> aleas, List<ModeleDecision> modeles) {
    return new ContenuScenario(
        new Metadonnees("Site web", "Livrer le site vitrine", 20_000),
        new Calendrier(10),
        List.of(
            new Tache("A", "Analyse", 2, "ANALYSTE", List.of()),
            new Tache("B", "Développement", 4, "DEV", List.of("A")),
            new Tache("C", "Tests", 2, "TESTEUR", List.of("B")),
            new Tache("D", "Documentation", 2, "DEV", List.of("A"))),
        List.of(
            new Personne("alice", "Alice", "ANALYSTE", 300),
            new Personne("bob", "Bob", "DEV", 350),
            new Personne("chloe", "Chloé", "DEV", 350),
            new Personne("david", "David", "TESTEUR", 300)),
        List.of(
            new Affectation("alice", "A"),
            new Affectation("bob", "B"),
            new Affectation("chloe", "D"),
            new Affectation("david", "C")),
        aleas,
        modeles,
        new Notation(40, 25, 20, 15));
  }
}
