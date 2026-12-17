package fr.ece.simulation.security.providers;

import fr.ece.simulation.security.services.Autorisation;
import fr.ece.simulation.security.services.Permission;
import fr.ece.simulation.security.services.Utilisateur;
import java.util.Set;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.stereotype.Component;

/**
 * Autorisation de développement : permissions lues dans {@code aspen.dev.utilisateurs}, portée
 * limitée à la classe du jeton. Utilisateur inconnu = refus.
 */
@Component
@EnableConfigurationProperties(UtilisateursDeDeveloppement.class)
@ConditionalOnProperty(name = "aspen.autorisation.mode", havingValue = "dev", matchIfMissing = true)
class AutorisationDeDeveloppement implements Autorisation {

  private final UtilisateursDeDeveloppement config;

  AutorisationDeDeveloppement(UtilisateursDeDeveloppement config) {
    this.config = config;
  }

  @Override
  public boolean autorise(Utilisateur utilisateur, Permission permission, String scopeId) {
    Set<String> permissions = config.utilisateurs().getOrDefault(utilisateur.id(), Set.of());
    return utilisateur.organisationId().equals(scopeId) && permissions.contains(permission.code());
  }
}
