package fr.ece.simulation.security.services;

import java.util.Optional;

/** Lit l'en-tête {@code Authorization: Bearer ...} ; vide si le jeton est absent ou invalide. */
public interface LecteurDeJeton {

  Optional<Utilisateur> lire(String enTeteAuthorization);
}
