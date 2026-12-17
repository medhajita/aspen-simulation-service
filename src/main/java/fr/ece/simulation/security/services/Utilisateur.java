package fr.ece.simulation.security.services;

/**
 * Utilisateur authentifié : {@code sub} du JWT, classe ({@code organization_id}) et jeton brut,
 * transmis tel quel au Security Service (jamais de jeton de service).
 */
public record Utilisateur(String id, String organisationId, String jeton) {

  @Override
  public String toString() {
    return "Utilisateur[id=" + id + ", organisationId=" + organisationId + "]";
  }
}
