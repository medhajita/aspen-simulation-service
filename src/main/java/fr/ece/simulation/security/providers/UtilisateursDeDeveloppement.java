package fr.ece.simulation.security.providers;

import java.util.Map;
import java.util.Set;
import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Utilisateurs de test et leurs permissions ({@code aspen.dev.utilisateurs}), en attendant le
 * Security Service. Des permissions seulement, jamais de rôle.
 */
@ConfigurationProperties("aspen.dev")
record UtilisateursDeDeveloppement(Map<String, Set<String>> utilisateurs) {

  UtilisateursDeDeveloppement {
    utilisateurs = utilisateurs == null ? Map.of() : Map.copyOf(utilisateurs);
  }
}
