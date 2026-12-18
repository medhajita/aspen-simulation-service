package fr.ece.security;

import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.MediaType;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;

/**
 * Liste les comptes d'une classe dans Keycloak avec un compte de service limité à la lecture des
 * utilisateurs. Le secret vient de l'environnement (jamais de Git).
 */
@Component
class AnnuaireKeycloak {

  record Membre(String id, String nom) {}

  private final RestClient http = RestClient.create();
  private final String url;
  private final String realm;
  private final String client;
  private final String secret;

  AnnuaireKeycloak(
      @Value("${security.annuaire.url:http://localhost:8180}") String url,
      @Value("${security.annuaire.realm:aspen}") String realm,
      @Value("${security.annuaire.client-id:security-annuaire}") String client,
      @Value("${SECURITY_ANNUAIRE_SECRET:}") String secret) {
    this.url = url;
    this.realm = realm;
    this.client = client;
    this.secret = secret;
  }

  boolean configure() {
    return !secret.isBlank();
  }

  @SuppressWarnings("unchecked")
  List<Membre> membres(String organisation, String role) {
    MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
    form.add("grant_type", "client_credentials");
    form.add("client_id", client);
    form.add("client_secret", secret);
    Map<String, Object> jeton =
        http.post()
            .uri(url + "/realms/" + realm + "/protocol/openid-connect/token")
            .contentType(MediaType.APPLICATION_FORM_URLENCODED)
            .body(form)
            .retrieve()
            .body(Map.class);
    List<Map<String, Object>> utilisateurs =
        http.get()
            .uri(url + "/admin/realms/" + realm + "/roles/" + role + "/users?max=500")
            .header("Authorization", "Bearer " + jeton.get("access_token"))
            .retrieve()
            .body(List.class);
    return utilisateurs.stream()
        .filter(u -> u.get("attributes") instanceof Map<?, ?> a && organisation.equals(premier(a)))
        .map(u -> new Membre((String) u.get("id"), (String) u.get("username")))
        .sorted((a, b) -> a.nom().compareToIgnoreCase(b.nom()))
        .toList();
  }

  private static Object premier(Map<?, ?> attributs) {
    return attributs.get("organization_id") instanceof List<?> l && !l.isEmpty() ? l.get(0) : null;
  }
}
