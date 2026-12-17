package fr.ece.simulation.shared.exceptions;

import java.util.List;

/** Données refusées, avec la liste des erreurs : HTTP 422. */
public class DonneesInvalidesException extends RuntimeException {

  private final List<String> erreurs;

  public DonneesInvalidesException(List<String> erreurs) {
    super(String.join(" ; ", erreurs));
    this.erreurs = List.copyOf(erreurs);
  }

  public List<String> erreurs() {
    return erreurs;
  }
}
