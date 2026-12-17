package fr.ece.simulation.shared.exceptions;

/** Permission refusée (DENY, erreur ou délai dépassé : fail closed) : HTTP 403. */
public class AccesRefuseException extends RuntimeException {

  public AccesRefuseException(String message) {
    super(message);
  }
}
