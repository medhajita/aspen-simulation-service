package fr.ece.simulation.shared.exceptions;

/** Ressource expirée (proposition de plus de 10 minutes) : HTTP 410. */
public class ExpireException extends RuntimeException {

  public ExpireException(String message) {
    super(message);
  }
}
