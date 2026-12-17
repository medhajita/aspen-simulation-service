package fr.ece.simulation.shared.exceptions;

/** Ressource absente ou invisible pour l'utilisateur : HTTP 404. */
public class RessourceIntrouvableException extends RuntimeException {

  public RessourceIntrouvableException(String message) {
    super(message);
  }
}
