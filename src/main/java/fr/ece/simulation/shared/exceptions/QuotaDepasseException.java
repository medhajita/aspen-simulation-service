package fr.ece.simulation.shared.exceptions;

/** Quota dépassé (IA : 10 requêtes par heure, une seule active) : HTTP 429. */
public class QuotaDepasseException extends RuntimeException {

  public QuotaDepasseException(String message) {
    super(message);
  }
}
