package fr.ece.simulation.security.providers;

import fr.ece.simulation.security.services.LecteurDeJeton;
import fr.ece.simulation.security.services.Utilisateur;
import java.util.List;
import java.util.Optional;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.security.oauth2.core.DelegatingOAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2Error;
import org.springframework.security.oauth2.core.OAuth2TokenValidator;
import org.springframework.security.oauth2.core.OAuth2TokenValidatorResult;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.security.oauth2.jwt.JwtValidators;
import org.springframework.security.oauth2.jwt.NimbusJwtDecoder;
import org.springframework.stereotype.Component;

/**
 * Lecture des vrais JWT de Keycloak (mode {@code integration}) : signature (JWKS), expiration,
 * émetteur et audience {@code simulation-service}. {@code sub} est l'identifiant de l'utilisateur,
 * {@code organization_id} sa classe. Jeton invalide = pas d'utilisateur (401).
 */
@Component
@EnableConfigurationProperties(SecuriteProperties.class)
@ConditionalOnProperty(name = "aspen.autorisation.mode", havingValue = "integration")
class JetonsKeycloak implements LecteurDeJeton {

  private static final Logger LOG = LoggerFactory.getLogger(JetonsKeycloak.class);

  private final JwtDecoder decodeur;

  @Autowired
  JetonsKeycloak(SecuriteProperties config) {
    this(decodeur(config.jwt()));
  }

  JetonsKeycloak(JwtDecoder decodeur) {
    this.decodeur = decodeur;
  }

  private static JwtDecoder decodeur(SecuriteProperties.Jwt jwt) {
    NimbusJwtDecoder decodeur = NimbusJwtDecoder.withJwkSetUri(jwt.jwkSetUri()).build();
    OAuth2TokenValidator<Jwt> audience =
        j ->
            j.getAudience() != null && j.getAudience().contains(jwt.audience())
                ? OAuth2TokenValidatorResult.success()
                : OAuth2TokenValidatorResult.failure(
                    new OAuth2Error("invalid_token", "audience incorrecte", null));
    decodeur.setJwtValidator(
        new DelegatingOAuth2TokenValidator<>(
            List.of(JwtValidators.createDefaultWithIssuer(jwt.issuer()), audience)));
    return decodeur;
  }

  @Override
  public Optional<Utilisateur> lire(String enTete) {
    if (enTete == null || !enTete.startsWith("Bearer ")) {
      return Optional.empty();
    }
    String jeton = enTete.substring("Bearer ".length()).trim();
    try {
      Jwt jwt = decodeur.decode(jeton);
      String sub = jwt.getSubject();
      String organisation = jwt.getClaimAsString("organization_id");
      if (sub == null || sub.isBlank() || organisation == null || organisation.isBlank()) {
        return Optional.empty();
      }
      return Optional.of(new Utilisateur(sub, organisation, jeton));
    } catch (JwtException e) {
      LOG.info("jeton refusé : {}", e.getMessage());
      return Optional.empty();
    }
  }
}
