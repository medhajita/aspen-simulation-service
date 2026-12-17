package fr.ece.simulation.shared.exceptions;

/** Jeton absent ou illisible : HTTP 401. */
public class NonAuthentifieException extends RuntimeException {

  public NonAuthentifieException(String message) {
    super(message);
  }
}
