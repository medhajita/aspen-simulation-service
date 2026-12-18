package fr.ece.security;

import java.util.List;
import java.util.Map;
import org.springframework.boot.context.properties.ConfigurationProperties;

/** Configuration : validation des jetons et permissions accordées à chaque rôle. */
@ConfigurationProperties("security")
public record ReglesProperties(Jwt jwt, Map<String, List<String>> roles) {

  public record Jwt(String issuer, String jwkSetUri, String audience) {}
}
