package fr.ece.simulation.shared.exceptions;

/** Opération incompatible avec l'état actuel de la ressource : HTTP 409. */
public class ConflitException extends RuntimeException {

  public ConflitException(String message) {
    super(message);
  }
}
