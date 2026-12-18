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
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * {@code GET /api/v1/organizations/{id}/members} : étudiants d'une classe. Réservé aux utilisateurs
 * qui ont la permission {@code class.read} sur cette classe (jeton transmis tel quel).
 */
@RestController
@RequestMapping("/api/v1/organizations")
class MembresController {

  private static final Logger LOG = LoggerFactory.getLogger(MembresController.class);

  private final JwtDecoder decodeur;
  private final PolitiqueAcces politique;
  private final AnnuaireKeycloak annuaire;

  MembresController(JwtDecoder decodeur, PolitiqueAcces politique, AnnuaireKeycloak annuaire) {
    this.decodeur = decodeur;
    this.politique = politique;
    this.annuaire = annuaire;
  }

  @GetMapping("/{organisation}/members")
  ResponseEntity<List<AnnuaireKeycloak.Membre>> etudiants(
      @RequestHeader(value = HttpHeaders.AUTHORIZATION, required = false) String entete,
      @PathVariable String organisation) {
    if (entete == null || !entete.startsWith("Bearer ")) {
      return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
    }
    Jwt jwt;
    try {
      jwt = decodeur.decode(entete.substring("Bearer ".length()).trim());
    } catch (JwtException e) {
      return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
    }
    boolean ok =
        politique.autorise(
            roles(jwt),
            jwt.getClaimAsString("organization_id"),
            "class.read",
            "ORGANIZATION",
            organisation);
    if (!ok) {
      return ResponseEntity.status(HttpStatus.FORBIDDEN).build();
    }
    if (!annuaire.configure()) {
      return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).build();
    }
    try {
      return ResponseEntity.ok(annuaire.membres(organisation, "etudiant"));
    } catch (RuntimeException e) {
      LOG.warn("annuaire indisponible : {}", e.getMessage());
      return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).build();
    }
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
