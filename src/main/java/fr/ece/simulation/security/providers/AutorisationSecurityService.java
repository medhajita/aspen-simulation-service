package fr.ece.simulation.security.providers;

import fr.ece.simulation.security.services.Autorisation;
import fr.ece.simulation.security.services.Permission;
import fr.ece.simulation.security.services.Utilisateur;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

/**
 * Autorisation d'intégration (CLAUDE.md §10) : {@code POST /api/v1/authorization/decisions} du
 * Security Service avec le JWT de l'utilisateur transmis tel quel (jamais de jeton de service),
 * portée {@code ORGANIZATION}. Seule la réponse {@code ALLOW} autorise : {@code DENY}, erreur HTTP,
 * réponse illisible ou délai dépassé donnent un refus (fail closed). Pas de cache en V1.
 */
@Component
@ConditionalOnProperty(name = "aspen.autorisation.mode", havingValue = "integration")
class AutorisationSecurityService implements Autorisation {

  private static final Logger LOG = LoggerFactory.getLogger(AutorisationSecurityService.class);

  private final RestClient client;

  @Autowired
  AutorisationSecurityService(SecuriteProperties config, RestClient.Builder builder) {
    SimpleClientHttpRequestFactory fabrique = new SimpleClientHttpRequestFactory();
    fabrique.setConnectTimeout(config.securityService().delaiConnexion());
    fabrique.setReadTimeout(config.securityService().delaiReponse());
    this.client = builder.baseUrl(config.securityService().url()).requestFactory(fabrique).build();
  }

  /** Pour les tests : client déjà configuré. */
  AutorisationSecurityService(RestClient client) {
    this.client = client;
  }

  @Override
  public boolean autorise(Utilisateur utilisateur, Permission permission, String scopeId) {
    try {
      Reponse reponse =
          client
              .post()
              .uri("/api/v1/authorization/decisions")
              .header(HttpHeaders.AUTHORIZATION, "Bearer " + utilisateur.jeton())
              .contentType(MediaType.APPLICATION_JSON)
              .body(
                  Map.of(
                      "permission",
                      permission.code(),
                      "scopeType",
                      "ORGANIZATION",
                      "scopeId",
                      scopeId))
              .retrieve()
              .body(Reponse.class);
      return reponse != null && "ALLOW".equals(reponse.decision());
    } catch (RuntimeException e) {
      LOG.warn("Security Service injoignable ou en erreur : {}", e.getClass().getSimpleName());
      return false;
    }
  }

  record Reponse(String decision) {}
}
