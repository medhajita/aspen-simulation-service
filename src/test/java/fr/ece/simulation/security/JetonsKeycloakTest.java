package fr.ece.simulation.security.providers;

import static org.assertj.core.api.Assertions.assertThat;

import java.time.Instant;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.security.oauth2.jwt.BadJwtException;
import org.springframework.security.oauth2.jwt.Jwt;
import org.springframework.security.oauth2.jwt.JwtDecoder;

class JetonsKeycloakTest {

  private static Jwt jwt(Map<String, Object> claims) {
    return new Jwt(
        "jeton", Instant.now(), Instant.now().plusSeconds(60), Map.of("alg", "RS256"), claims);
  }

  private static JetonsKeycloak avec(JwtDecoder decodeur) {
    return new JetonsKeycloak(decodeur);
  }

  @Test
  void un_jeton_valide_donne_l_utilisateur_avec_son_jeton_brut() {
    JetonsKeycloak lecteur =
        avec(j -> jwt(Map.of("sub", "abc-123", "organization_id", "classe-1")));

    var u = lecteur.lire("Bearer brut.du.jeton").orElseThrow();

    assertThat(u.id()).isEqualTo("abc-123");
    assertThat(u.organisationId()).isEqualTo("classe-1");
    assertThat(u.jeton()).isEqualTo("brut.du.jeton");
  }

  @Test
  void un_jeton_rejete_par_le_decodeur_ne_donne_personne() {
    JetonsKeycloak lecteur =
        avec(j -> {
          throw new BadJwtException("signature invalide");
        });

    assertThat(lecteur.lire("Bearer x.y.z")).isEmpty();
  }

  @Test
  void sans_classe_ou_sans_en_tete_personne() {
    JetonsKeycloak lecteur = avec(j -> jwt(Map.of("sub", "abc-123")));

    assertThat(lecteur.lire("Bearer x.y.z")).isEmpty();
    assertThat(lecteur.lire(null)).isEmpty();
    assertThat(lecteur.lire("Basic abc")).isEmpty();
  }
}
