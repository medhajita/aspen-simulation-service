package fr.ece.security;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Component;

/**
 * Décision d'autorisation. ALLOW seulement si un rôle du jeton accorde la permission, que la portée
 * est {@code ORGANIZATION} et que son identifiant est la classe du jeton. Tout le reste est DENY.
 */
@Component
public class PolitiqueAcces {

  private final Map<String, List<String>> roles;

  public PolitiqueAcces(ReglesProperties regles) {
    this.roles = regles.roles() == null ? Map.of() : regles.roles();
  }

  public boolean autorise(
      Collection<String> rolesDuJeton,
      String organisationDuJeton,
      String permission,
      String scopeType,
      String scopeId) {
    if (permission == null || scopeId == null || !"ORGANIZATION".equals(scopeType)) {
      return false;
    }
    if (organisationDuJeton == null || !organisationDuJeton.equals(scopeId)) {
      return false;
    }
    return rolesDuJeton.stream()
        .anyMatch(role -> roles.getOrDefault(role, List.of()).contains(permission));
  }
}
