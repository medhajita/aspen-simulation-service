package fr.ece.simulation.engine;

/** Décision refusée par le moteur : la raison est lisible par l'étudiant. */
public class DecisionInvalideException extends RuntimeException {

  private final transient Decision decision;

  public DecisionInvalideException(Decision decision, String raison) {
    super(raison);
    this.decision = decision;
  }

  public Decision decision() {
    return decision;
  }
}
