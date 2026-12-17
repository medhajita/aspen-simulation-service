package fr.ece.simulation;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Import PMS simulé (étape 10) : aperçu, rapport, valeurs par défaut à valider. */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class PmsApiIT {

  private static final String ENSEIGNANT = JetonsDeTest.bearer("enseignant-dev", "classe-dev");
  private static final String ETUDIANT = JetonsDeTest.bearer("etudiant-dev", "classe-dev");

  @LocalServerPort private int port;

  @Autowired private JsonMapper json;

  private final HttpClient client = HttpClient.newHttpClient();

  record Reponse(int statut, JsonNode corps) {}

  private Reponse appeler(String methode, String chemin, String corps, String jeton)
      throws Exception {
    HttpRequest requete =
        HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1" + chemin))
            .header("Content-Type", "application/json")
            .header("Authorization", jeton)
            .method(
                methode,
                corps == null
                    ? HttpRequest.BodyPublishers.noBody()
                    : HttpRequest.BodyPublishers.ofString(corps))
            .build();
    HttpResponse<String> r = client.send(requete, HttpResponse.BodyHandlers.ofString());
    String texte = r.body();
    return new Reponse(
        r.statusCode(), texte == null || texte.isBlank() ? null : json.readTree(texte));
  }

  @Test
  void lister_les_projets_du_pms() throws Exception {
    Reponse r = appeler("GET", "/pms/projects", null, ENSEIGNANT);
    assertThat(r.statut()).isEqualTo(200);
    assertThat(r.corps().findValuesAsString("id")).contains("pms-demo-1");
    assertThat(appeler("GET", "/pms/projects", null, ETUDIANT).statut()).isEqualTo(403);
  }

  @Test
  void importer_puis_valider_les_defauts_avant_de_publier() throws Exception {
    Reponse r =
        appeler("POST", "/scenarios/import-pms", "{\"projectId\":\"pms-demo-1\"}", ENSEIGNANT);
    assertThat(r.statut()).isEqualTo(201);
    JsonNode scenario = r.corps().get("scenario");
    assertThat(scenario.get("source").asString()).isEqualTo("PMS");
    assertThat(scenario.get("sourceProjectId").asString()).isEqualTo("pms-demo-1");
    assertThat(scenario.get("latestVersion").get("defaultsValidated").asBoolean()).isFalse();
    assertThat(r.corps().get("rapport").get("rejets").size()).isPositive();
    String id = scenario.get("id").asString();

    assertThat(appeler("POST", "/scenarios/" + id + "/publish", null, ENSEIGNANT).statut())
        .as("valeurs par défaut non validées")
        .isEqualTo(409);
    Reponse valide = appeler("PUT", "/scenarios/" + id, "{\"defaultsValidated\":true}", ENSEIGNANT);
    assertThat(valide.corps().get("latestVersion").get("defaultsValidated").asBoolean()).isTrue();
    assertThat(appeler("POST", "/scenarios/" + id + "/publish", null, ENSEIGNANT).statut())
        .isEqualTo(200);
  }

  @Test
  void un_projet_inconnu_donne_404() throws Exception {
    assertThat(
            appeler("POST", "/scenarios/import-pms", "{\"projectId\":\"inconnu\"}", ENSEIGNANT)
                .statut())
        .isEqualTo(404);
  }
}
