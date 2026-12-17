package fr.ece.simulation.security.providers;

import fr.ece.simulation.security.services.LecteurDeJeton;
import fr.ece.simulation.security.services.Utilisateur;
import java.nio.charset.StandardCharsets;
import java.util.Base64;
import java.util.Optional;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;
import tools.jackson.core.JacksonException;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/**
 * Faux JWT de développement (CLAUDE.md §10) : format JWT non signé ({@code alg: none}) avec les
 * claims {@code sub} et {@code organization_id}. Uniquement en mode {@code dev} : aucune signature
 * n'est vérifiée.
 */
@Component
@ConditionalOnProperty(name = "aspen.autorisation.mode", havingValue = "dev", matchIfMissing = true)
public class JetonsDeDeveloppement implements LecteurDeJeton {

  private static final Base64.Encoder ENCODEUR = Base64.getUrlEncoder().withoutPadding();
  private static final String ENTETE =
      ENCODEUR.encodeToString(
          "{\"alg\":\"none\",\"typ\":\"JWT\"}".getBytes(StandardCharsets.UTF_8));

  private final JsonMapper jsonMapper;

  public JetonsDeDeveloppement(JsonMapper jsonMapper) {
    this.jsonMapper = jsonMapper;
  }

  public String creer(String sub, String organisationId) {
    String charge =
        jsonMapper.writeValueAsString(
            jsonMapper.createObjectNode().put("sub", sub).put("organization_id", organisationId));
    return ENTETE + "." + ENCODEUR.encodeToString(charge.getBytes(StandardCharsets.UTF_8)) + ".";
  }

  @Override
  public Optional<Utilisateur> lire(String enTete) {
    if (enTete == null || !enTete.startsWith("Bearer ")) {
      return Optional.empty();
    }
    String jeton = enTete.substring("Bearer ".length()).trim();
    String[] parties = jeton.split("\\.", -1);
    if (parties.length != 3) {
      return Optional.empty();
    }
    try {
      JsonNode charge = jsonMapper.readTree(Base64.getUrlDecoder().decode(parties[1]));
      String sub = charge.path("sub").asString("");
      String organisation = charge.path("organization_id").asString("");
      if (sub.isBlank() || organisation.isBlank()) {
        return Optional.empty();
      }
      return Optional.of(new Utilisateur(sub, organisation, jeton));
    } catch (IllegalArgumentException | JacksonException e) {
      return Optional.empty();
    }
  }
}
