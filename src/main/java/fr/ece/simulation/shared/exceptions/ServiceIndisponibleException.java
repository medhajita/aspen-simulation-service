package fr.ece.simulation.shared.exceptions;

/** Service externe indisponible ou trop lent (IA) : HTTP 503. */
public class ServiceIndisponibleException extends RuntimeException {

  public ServiceIndisponibleException(String message) {
    super(message);
  }
}
