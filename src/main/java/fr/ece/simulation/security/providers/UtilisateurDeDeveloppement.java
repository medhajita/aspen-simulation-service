package fr.ece.simulation.security.providers;

import fr.ece.simulation.security.services.UtilisateurCourant;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Component;

/** Utilisateur fixe de développement, en attendant les faux JWT de l'étape 8. */
@Component
class UtilisateurDeDeveloppement implements UtilisateurCourant {

  private final String id;
  private final String organisationId;

  UtilisateurDeDeveloppement(
      @Value("${aspen.dev.utilisateur:enseignant-dev}") String id,
      @Value("${aspen.dev.organisation:classe-dev}") String organisationId) {
    this.id = id;
    this.organisationId = organisationId;
  }

  @Override
  public String id() {
    return id;
  }

  @Override
  public String organisationId() {
    return organisationId;
  }
}
