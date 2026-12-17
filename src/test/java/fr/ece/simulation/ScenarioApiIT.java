package fr.ece.simulation;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.IOException;
import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;
import tools.jackson.databind.node.ObjectNode;

/** API des scénarios (étape 4) : import JSON, versions, publication, archivage. */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class ScenarioApiIT {

  @LocalServerPort private int port;

  @Autowired private JsonMapper json;

  @Autowired private JdbcTemplate jdbc;

  private final HttpClient client = HttpClient.newHttpClient();

  record Reponse(int statut, JsonNode corps) {}

  private Reponse appeler(String methode, String chemin, String corps) throws Exception {
    HttpRequest.Builder requete =
        HttpRequest.newBuilder(
                URI.create("http://localhost:" + port + "/api/v1/scenarios" + chemin))
            .header("Content-Type", "application/json")
            .header("Authorization", JetonsDeTest.bearer("enseignant-dev", JetonsDeTest.CLASSE))
            .method(
                methode,
                corps == null
                    ? HttpRequest.BodyPublishers.noBody()
                    : HttpRequest.BodyPublishers.ofString(corps));
    HttpResponse<String> reponse =
        client.send(requete.build(), HttpResponse.BodyHandlers.ofString());
    String texte = reponse.body();
    return new Reponse(
        reponse.statusCode(), texte == null || texte.isBlank() ? null : json.readTree(texte));
  }

  private static String exemple() throws IOException {
    try (InputStream in = ScenarioApiIT.class.getResourceAsStream("/scenarios/exemple.json")) {
      return new String(in.readAllBytes(), StandardCharsets.UTF_8);
    }
  }

  private ObjectNode exempleModifiable() throws IOException {
    return (ObjectNode) json.readTree(exemple());
  }

  private String importer() throws Exception {
    Reponse r = appeler("POST", "/import", exemple());
    assertThat(r.statut()).isEqualTo(201);
    return r.corps().get("id").asString();
  }

  @Test
  void importer_cree_un_brouillon_en_version_1() throws Exception {
    Reponse r = appeler("POST", "/import", exemple());
    assertThat(r.statut()).isEqualTo(201);
    JsonNode s = r.corps();
    assertThat(s.get("title").asString()).isEqualTo("Site web");
    assertThat(s.get("status").asString()).isEqualTo("BROUILLON");
    assertThat(s.get("source").asString()).isEqualTo("JSON");
    assertThat(s.get("ownerId").asString()).isEqualTo("enseignant-dev");
    JsonNode v = s.get("latestVersion");
    assertThat(v.get("versionNumber").asInt()).isEqualTo(1);
    assertThat(v.get("contentHash").asString()).hasSize(64);
    assertThat(v.get("publishedAt").isNull()).isTrue();
    assertThat(v.get("content").get("taches")).hasSize(4);

    Reponse lu = appeler("GET", "/" + s.get("id").asString(), null);
    assertThat(lu.statut()).isEqualTo(200);
    assertThat(lu.corps()).isEqualTo(s);
    assertThat(appeler("GET", "", null).corps().findValuesAsString("id"))
        .contains(s.get("id").asString());
  }

  @Test
  void creer_manuellement_exige_un_titre() throws Exception {
    String corps = "{\"title\":\"Mon projet\",\"content\":" + exemple() + "}";
    Reponse ok = appeler("POST", "", corps);
    assertThat(ok.statut()).isEqualTo(201);
    assertThat(ok.corps().get("source").asString()).isEqualTo("MANUAL");

    Reponse sansTitre = appeler("POST", "", "{\"title\":\" \",\"content\":" + exemple() + "}");
    assertThat(sansTitre.statut()).isEqualTo(422);
  }

  @Test
  void publier_puis_modifier_cree_une_nouvelle_version_sans_toucher_la_publiee() throws Exception {
    String id = importer();
    Reponse publie = appeler("POST", "/" + id + "/publish", null);
    assertThat(publie.statut()).isEqualTo(200);
    assertThat(publie.corps().get("status").asString()).isEqualTo("PUBLIE");
    String hashV1 = publie.corps().get("latestVersion").get("contentHash").asString();
    assertThat(appeler("POST", "/" + id + "/publish", null).statut()).isEqualTo(409);

    ObjectNode contenu = exempleModifiable();
    ((ObjectNode) contenu.get("calendrier")).put("duree", 12);
    Reponse modifie = appeler("PUT", "/" + id, "{\"content\":" + contenu + "}");
    assertThat(modifie.statut()).isEqualTo(200);
    JsonNode v2 = modifie.corps().get("latestVersion");
    assertThat(v2.get("versionNumber").asInt()).isEqualTo(2);
    assertThat(v2.get("publishedAt").isNull()).isTrue();
    assertThat(modifie.corps().get("status").asString()).isEqualTo("PUBLIE");

    String hashEnBase =
        jdbc.queryForObject(
            "select content_hash from scenario_versions where scenario_id = ?::uuid"
                + " and version_number = 1 and published_at is not null",
            String.class,
            id);
    assertThat(hashEnBase).isEqualTo(hashV1);
    assertThat(appeler("POST", "/" + id + "/publish", null).statut()).isEqualTo(200);
  }

  @Test
  void modifier_un_brouillon_remplace_sa_version() throws Exception {
    String id = importer();
    ObjectNode contenu = exempleModifiable();
    ((ObjectNode) contenu.get("metadonnees")).put("budget", 25000);
    Reponse r =
        appeler("PUT", "/" + id, "{\"title\":\"Nouveau titre\",\"content\":" + contenu + "}");
    assertThat(r.statut()).isEqualTo(200);
    assertThat(r.corps().get("title").asString()).isEqualTo("Nouveau titre");
    assertThat(r.corps().get("latestVersion").get("versionNumber").asInt()).isEqualTo(1);
    assertThat(
            r.corps().get("latestVersion").get("content").get("metadonnees").get("budget").asLong())
        .isEqualTo(25000);
  }

  @Test
  void un_scenario_archive_ne_change_plus() throws Exception {
    String id = importer();
    Reponse archive = appeler("POST", "/" + id + "/archive", null);
    assertThat(archive.corps().get("status").asString()).isEqualTo("ARCHIVE");
    assertThat(appeler("POST", "/" + id + "/publish", null).statut()).isEqualTo(409);
    assertThat(appeler("PUT", "/" + id, "{\"title\":\"x\"}").statut()).isEqualTo(409);
  }

  @Test
  void un_contenu_incoherent_est_refuse_avec_les_erreurs() throws Exception {
    ObjectNode depInconnue = exempleModifiable();
    ((ObjectNode) depInconnue.get("taches").get(0)).putArray("dependances").add("Z");
    Reponse r = appeler("POST", "/import", depInconnue.toString());
    assertThat(r.statut()).isEqualTo(422);
    assertThat(r.corps().get("erreurs").toString()).contains("tâche inconnue : Z");

    ObjectNode cycle = exempleModifiable();
    ((ObjectNode) cycle.get("taches").get(0)).putArray("dependances").add("C");
    assertThat(appeler("POST", "/import", cycle.toString()).corps().get("erreurs").toString())
        .contains("circulaires");

    ObjectNode sansTaches = exempleModifiable();
    sansTaches.remove("taches");
    Reponse manquant = appeler("POST", "/import", sansTaches.toString());
    assertThat(manquant.statut()).isEqualTo(422);
    assertThat(manquant.corps().get("erreurs").toString()).contains("taches est obligatoire");

    ObjectNode mauvaisRole = exempleModifiable();
    ((ObjectNode) mauvaisRole.get("affectationsInitiales").get(0)).put("tacheId", "B");
    assertThat(appeler("POST", "/import", mauvaisRole.toString()).statut()).isEqualTo(422);
  }

  @Test
  void un_scenario_inconnu_donne_404() throws Exception {
    assertThat(appeler("GET", "/00000000-0000-0000-0000-000000000000", null).statut())
        .isEqualTo(404);
  }
}
