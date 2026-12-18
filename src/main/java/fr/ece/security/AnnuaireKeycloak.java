package fr.ece.security;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.MediaType;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestClient;

/**
 * Comptes et classes dans Keycloak, avec un compte de service limité (lecture + gestion des
 * utilisateurs). Le secret vient de l'environnement (jamais de Git).
 *
 * <p>Modèle : attribut {@code organization_id} (le groupe d'enseignement, commun aux scénarios),
 * attribut {@code class_id} d'un étudiant (sa classe), attribut multi-valué {@code classes} d'un
 * enseignant (les classes qu'il gère).
 */
@Component
class AnnuaireKeycloak {

  record Membre(String id, String nom, String email, String classe) {}

  private final RestClient http = RestClient.builder().requestFactory(fabrique()).build();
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

  /** Délais courts, sans connexion gardée en réserve (une coupure de Keycloak ne la rend pas morte). */
  private static SimpleClientHttpRequestFactory fabrique() {
    SimpleClientHttpRequestFactory f = new SimpleClientHttpRequestFactory();
    f.setConnectTimeout(3000);
    f.setReadTimeout(8000);
    return f;
  }

  boolean configure() {
    return !secret.isBlank();
  }

  /** Classes gérées par un enseignant. */
  List<String> classesDe(String enseignantId) {
    return valeurs(utilisateur(enseignantId), "classes");
  }

  /** Ajoute une classe à l'enseignant (sans doublon). */
  List<String> ajouterClasse(String enseignantId, String classe) {
    Map<String, Object> u = utilisateur(enseignantId);
    List<String> classes = new ArrayList<>(valeurs(u, "classes"));
    if (!classes.contains(classe)) {
      classes.add(classe);
    }
    Map<String, List<String>> attributs = attributs(u);
    attributs.put("classes", classes);
    u.put("attributes", attributs);
    http.put()
        .uri(admin("/users/" + enseignantId))
        .header("Authorization", "Bearer " + jeton())
        .contentType(MediaType.APPLICATION_JSON)
        .body(u)
        .retrieve()
        .toBodilessEntity();
    return classes;
  }

  /** Renomme une classe de l'enseignant et reporte le nouveau nom sur ses étudiants. */
  List<String> renommerClasse(String enseignantId, String organisation, String ancien, String nouveau) {
    Map<String, Object> u = utilisateur(enseignantId);
    List<String> classes = new ArrayList<>(valeurs(u, "classes"));
    classes.replaceAll(c -> c.equals(ancien) ? nouveau : c);
    ecrireClasses(u, enseignantId, classes);
    for (Membre m : etudiants(organisation, List.of(ancien))) {
      Map<String, Object> e = utilisateur(m.id());
      Map<String, List<String>> attributs = attributs(e);
      attributs.put("class_id", List.of(nouveau));
      e.put("attributes", attributs);
      mettreAJour(m.id(), e);
    }
    return classes;
  }

  /** Retire une classe de l'enseignant. */
  List<String> supprimerClasse(String enseignantId, String classe) {
    Map<String, Object> u = utilisateur(enseignantId);
    List<String> classes = new ArrayList<>(valeurs(u, "classes"));
    classes.remove(classe);
    ecrireClasses(u, enseignantId, classes);
    return classes;
  }

  /** Un étudiant de l'organisation et de la classe données (null s'il n'existe pas). */
  Membre etudiant(String organisation, String id, List<String> classes) {
    return etudiants(organisation, classes).stream().filter(m -> m.id().equals(id)).findFirst().orElse(null);
  }

  /** Modifie email, classe et/ou mot de passe temporaire d'un étudiant. */
  Membre modifierEtudiant(String id, String email, String classe, String motDePasse) {
    Map<String, Object> e = utilisateur(id);
    if (email != null) {
      e.put("email", email);
    }
    if (classe != null) {
      Map<String, List<String>> attributs = attributs(e);
      attributs.put("class_id", List.of(classe));
      e.put("attributes", attributs);
    }
    mettreAJour(id, e);
    if (motDePasse != null) {
      http.put()
          .uri(admin("/users/" + id + "/reset-password"))
          .header("Authorization", "Bearer " + jeton())
          .contentType(MediaType.APPLICATION_JSON)
          .body(Map.of("type", "password", "value", motDePasse, "temporary", true))
          .retrieve()
          .toBodilessEntity();
    }
    List<String> c = valeurs(e, "class_id");
    return new Membre(id, (String) e.get("username"), (String) e.get("email"), c.isEmpty() ? null : c.get(0));
  }

  void supprimerEtudiant(String id) {
    http.delete()
        .uri(admin("/users/" + id))
        .header("Authorization", "Bearer " + jeton())
        .retrieve()
        .toBodilessEntity();
  }

  private void ecrireClasses(Map<String, Object> u, String id, List<String> classes) {
    Map<String, List<String>> attributs = attributs(u);
    attributs.put("classes", classes);
    u.put("attributes", attributs);
    mettreAJour(id, u);
  }

  private void mettreAJour(String id, Map<String, Object> u) {
    http.put()
        .uri(admin("/users/" + id))
        .header("Authorization", "Bearer " + jeton())
        .contentType(MediaType.APPLICATION_JSON)
        .body(u)
        .retrieve()
        .toBodilessEntity();
  }

  /** Étudiants de l'organisation dont la classe est dans {@code classes}. */
  @SuppressWarnings("unchecked")
  List<Membre> etudiants(String organisation, List<String> classes) {
    List<Map<String, Object>> utilisateurs =
        http.get()
            .uri(admin("/roles/etudiant/users?max=1000&briefRepresentation=false"))
            .header("Authorization", "Bearer " + jeton())
            .retrieve()
            .body(new ParameterizedTypeReference<List<Map<String, Object>>>() {});
    return utilisateurs.stream()
        .filter(u -> valeurs(u, "organization_id").contains(organisation))
        .filter(u -> classes.stream().anyMatch(valeurs(u, "class_id")::contains))
        .map(
            u -> {
              List<String> c = valeurs(u, "class_id");
              return new Membre(
                  (String) u.get("id"),
                  (String) u.get("username"),
                  (String) u.get("email"),
                  c.isEmpty() ? null : c.get(0));
            })
        .sorted((a, b) -> a.nom().compareToIgnoreCase(b.nom()))
        .toList();
  }

  /** Crée un compte étudiant (mot de passe temporaire : à changer à la première connexion). */
  Membre creerEtudiant(
      String organisation, String classe, String username, String email, String motDePasse) {
    Map<String, Object> corps = new LinkedHashMap<>();
    corps.put("username", username);
    corps.put("email", email);
    corps.put("enabled", true);
    corps.put("emailVerified", true);
    corps.put(
        "attributes", Map.of("organization_id", List.of(organisation), "class_id", List.of(classe)));
    corps.put(
        "credentials",
        List.of(Map.of("type", "password", "value", motDePasse, "temporary", true)));
    String jeton = jeton();
    var reponse =
        http.post()
            .uri(admin("/users"))
            .header("Authorization", "Bearer " + jeton)
            .contentType(MediaType.APPLICATION_JSON)
            .body(corps)
            .retrieve()
            .toBodilessEntity();
    String emplacement = reponse.getHeaders().getFirst("Location");
    String id = emplacement.substring(emplacement.lastIndexOf('/') + 1);
    Map<String, Object> role =
        http.get()
            .uri(admin("/roles/etudiant"))
            .header("Authorization", "Bearer " + jeton)
            .retrieve()
            .body(new ParameterizedTypeReference<Map<String, Object>>() {});
    http.post()
        .uri(admin("/users/" + id + "/role-mappings/realm"))
        .header("Authorization", "Bearer " + jeton)
        .contentType(MediaType.APPLICATION_JSON)
        .body(List.of(Map.of("id", role.get("id"), "name", role.get("name"))))
        .retrieve()
        .toBodilessEntity();
    return new Membre(id, username, email, classe);
  }

  // --- Interne ---------------------------------------------------------------------------

  private String admin(String chemin) {
    return url + "/admin/realms/" + realm + chemin;
  }

  private Map<String, Object> utilisateur(String id) {
    return http.get()
        .uri(admin("/users/" + id))
        .header("Authorization", "Bearer " + jeton())
        .retrieve()
        .body(new ParameterizedTypeReference<Map<String, Object>>() {});
  }

  @SuppressWarnings("unchecked")
  private static Map<String, List<String>> attributs(Map<String, Object> utilisateur) {
    Object a = utilisateur.get("attributes");
    return a instanceof Map<?, ?> m ? new LinkedHashMap<>((Map<String, List<String>>) m) : new LinkedHashMap<>();
  }

  private static List<String> valeurs(Map<String, Object> utilisateur, String nom) {
    List<String> v = attributs(utilisateur).get(nom);
    return v == null ? List.of() : v;
  }

  @SuppressWarnings("unchecked")
  private String jeton() {
    MultiValueMap<String, String> form = new LinkedMultiValueMap<>();
    form.add("grant_type", "client_credentials");
    form.add("client_id", client);
    form.add("client_secret", secret);
    Map<String, Object> reponse =
        http.post()
            .uri(url + "/realms/" + realm + "/protocol/openid-connect/token")
            .contentType(MediaType.APPLICATION_FORM_URLENCODED)
            .body(form)
            .retrieve()
            .body(Map.class);
    return (String) reponse.get("access_token");
  }
}
