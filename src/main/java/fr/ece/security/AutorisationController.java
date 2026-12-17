package fr.ece.security;

import java.util.List;
import java.util.Map;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;
import org.springframework.security.oauth2.jwt.JwtException;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** {@code POST /api/v1/authorization/decisions} : le jeton de l'utilisateur est transmis tel quel. */
@RestController
@RequestMapping("/api/v1/authorization")
class AutorisationController {

  private static final Logger LOG = LoggerFactory.getLogger(AutorisationController.class);

  record Demande(String permission, String scopeType, String scopeId) {}

  record Decision(String decision) {}

  private final JwtDecoder decodeur;
  private final PolitiqueAcces politique;

  AutorisationController(JwtDecoder decodeur, PolitiqueAcces politique) {
    this.decodeur = decodeur;
    this.politique = politique;
  }

  @PostMapping("/decisions")
  ResponseEntity<Decision> decider(
      @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String entete,
      @RequestBody Demande demande) {
    if (entete == null || !entete.startsWith("Bearer ")) {
      return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
    }
    Jwt jwt;
    try {
      jwt = decodeur.decode(entete.substring("Bearer ".length()).trim());
    } catch (JwtException e) {
      LOG.info("jeton refusé : {}", e.getMessage());
      return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
    }
    boolean ok =
        politique.autorise(
            roles(jwt),
            jwt.getClaimAsString("organization_id"),
            demande.permission(),
            demande.scopeType(),
            demande.scopeId());
    return ResponseEntity.ok(new Decision(ok ? "ALLOW" : "DENY"));
  }

  @SuppressWarnings("unchecked")
  private static List<String> roles(Jwt jwt) {
    Object acces = jwt.getClaim("realm_access");
    if (acces instanceof Map<?, ?> m && m.get("roles") instanceof List<?> r) {
      return (List<String>) r;
    }
    return List.of();
  }
}
