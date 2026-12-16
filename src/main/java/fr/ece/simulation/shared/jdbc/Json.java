package fr.ece.simulation.shared.jdbc;

import java.util.Objects;

/**
 * Document JSON stocké dans une colonne PostgreSQL {@code JSONB}.
 *
 * <p>Le texte est conservé tel quel ; PostgreSQL peut le normaliser (espaces, ordre des clés).
 */
public record Json(String valeur) {

  public Json {
    Objects.requireNonNull(valeur, "valeur");
  }

  public static Json of(String valeur) {
    return new Json(valeur);
  }
}
