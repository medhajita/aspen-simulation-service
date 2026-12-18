package fr.ece.simulation.security.providers;

import java.time.Duration;
import org.springframework.boot.context.properties.ConfigurationProperties;

/** Mode intégration : validation des jetons Keycloak et appel du Security Service. */
@ConfigurationProperties("aspen.securite")
record SecuriteProperties(Jwt jwt, SecurityService securityService) {

  record Jwt(String issuer, String jwkSetUri, String audience) {}

  record SecurityService(String url, Duration delaiConnexion, Duration delaiReponse) {}
}
