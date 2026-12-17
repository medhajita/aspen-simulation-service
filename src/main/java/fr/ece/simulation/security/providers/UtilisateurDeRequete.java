package fr.ece.simulation.security.providers;

import fr.ece.simulation.security.services.Utilisateur;
import fr.ece.simulation.security.services.UtilisateurCourant;
import fr.ece.simulation.shared.exceptions.NonAuthentifieException;
import org.springframework.stereotype.Component;

/** Utilisateur posé par {@link ControleAcces} pour la durée de la requête. */
@Component
class UtilisateurDeRequete implements UtilisateurCourant {

  private final ThreadLocal<Utilisateur> courant = new ThreadLocal<>();

  void definir(Utilisateur utilisateur) {
    courant.set(utilisateur);
  }

  void effacer() {
    courant.remove();
  }

  @Override
  public Utilisateur utilisateur() {
    Utilisateur u = courant.get();
    if (u == null) {
      throw new NonAuthentifieException("authentification requise");
    }
    return u;
  }

  @Override
  public Runnable lier(Runnable action) {
    Utilisateur u = utilisateur();
    return () -> {
      courant.set(u);
      try {
        action.run();
      } finally {
        courant.remove();
      }
    };
  }
}
