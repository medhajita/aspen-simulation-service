package fr.ece.simulation.shared.web;

import fr.ece.simulation.shared.entities.IdempotencyKey;
import fr.ece.simulation.shared.exceptions.ConflitException;
import fr.ece.simulation.shared.exceptions.DonneesInvalidesException;
import fr.ece.simulation.shared.jdbc.Json;
import fr.ece.simulation.shared.repository.IdempotencyKeyRepository;
import jakarta.servlet.http.HttpServletRequest;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.time.Duration;
import java.time.Instant;
import java.util.HexFormat;
import java.util.List;
import java.util.Optional;
import java.util.function.Supplier;
import org.springframework.http.HttpHeaders;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

/**
 * En-tête {@code Idempotency-Key} (CLAUDE.md §6) : la même clé avec la même requête renvoie la
 * réponse mémorisée pendant 24 h, sans refaire l'écriture. Même clé avec une autre requête : 422.
 * Requête encore en cours : 409. Les erreurs ne sont pas mémorisées (on peut réessayer).
 */
@Component
public class Idempotence {

  public static final String EN_TETE = "Idempotency-Key";
  static final Duration DUREE = Duration.ofHours(24);

  private final IdempotencyKeyRepository cles;
  private final JsonMapper jsonMapper;

  public Idempotence(IdempotencyKeyRepository cles, JsonMapper jsonMapper) {
    this.cles = cles;
    this.jsonMapper = jsonMapper;
  }

  /**
   * @param utilisateur la portée inclut l'utilisateur, la méthode et le chemin
   * @param cle valeur de l'en-tête ; si absente, l'action s'exécute normalement
   */
  public ResponseEntity<?> executer(
      String utilisateur,
      HttpServletRequest requete,
      String cle,
      Object corps,
      Supplier<ResponseEntity<?>> action) {
    if (cle == null || cle.isBlank()) {
      return action.get();
    }
    if (cle.length() > 200) {
      throw new DonneesInvalidesException(List.of("Idempotency-Key trop longue"));
    }
    String portee = utilisateur + " " + requete.getMethod() + " " + requete.getRequestURI();
    String empreinte = empreinte(corps == null ? "" : jsonMapper.writeValueAsString(corps));

    Optional<IdempotencyKey> existante = cles.findByScopeAndIdempotencyKey(portee, cle);
    if (existante.isPresent() && existante.get().expiresAt().isBefore(Instant.now())) {
      cles.delete(existante.get());
      existante = Optional.empty();
    }
    if (existante.isPresent()) {
      IdempotencyKey k = existante.get();
      if (!k.requestHash().equals(empreinte)) {
        throw new DonneesInvalidesException(
            List.of("Idempotency-Key déjà utilisée pour une autre requête"));
      }
      if (k.response() == null) {
        throw new ConflitException("requête identique en cours de traitement");
      }
      return rejouer(jsonMapper.readTree(k.response().valeur()));
    }

    IdempotencyKey reservee =
        cles.save(
            new IdempotencyKey(
                null, portee, cle, empreinte, null, Instant.now().plus(DUREE), null));
    ResponseEntity<?> reponse;
    try {
      reponse = action.get();
    } catch (RuntimeException e) {
      cles.deleteById(reservee.id());
      throw e;
    }
    ObjectNode memoire = jsonMapper.createObjectNode();
    memoire.put("status", reponse.getStatusCode().value());
    memoire.put("etag", reponse.getHeaders().getETag());
    memoire.set("body", jsonMapper.valueToTree(reponse.getBody()));
    cles.save(
        new IdempotencyKey(
            reservee.id(),
            portee,
            cle,
            empreinte,
            Json.of(jsonMapper.writeValueAsString(memoire)),
            reservee.expiresAt(),
            null));
    return reponse;
  }

  private static ResponseEntity<?> rejouer(JsonNode memoire) {
    ResponseEntity.BodyBuilder reponse = ResponseEntity.status(memoire.get("status").asInt());
    JsonNode etag = memoire.get("etag");
    if (etag != null && !etag.isNull()) {
      reponse.header(HttpHeaders.ETAG, etag.asString());
    }
    JsonNode corps = memoire.get("body");
    return corps == null || corps.isNull() ? reponse.build() : reponse.body(corps);
  }

  private static String empreinte(String texte) {
    try {
      return HexFormat.of()
          .formatHex(
              MessageDigest.getInstance("SHA-256").digest(texte.getBytes(StandardCharsets.UTF_8)));
    } catch (NoSuchAlgorithmException e) {
      throw new IllegalStateException("SHA-256 indisponible", e);
    }
  }
}
