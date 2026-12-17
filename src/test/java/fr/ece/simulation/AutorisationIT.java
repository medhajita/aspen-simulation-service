package fr.ece.simulation;

import static org.assertj.core.api.Assertions.assertThat;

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
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Port d'autorisation de développement (étape 8) : 401, 403, portée de la classe. */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class AutorisationIT {

  private static final String ENSEIGNANT = JetonsDeTest.bearer("enseignant-dev", "classe-dev");
  private static final String ETUDIANT = JetonsDeTest.bearer("etudiant-dev", "classe-dev");

  @LocalServerPort private int port;

  @Autowired private JsonMapper json;

  private final HttpClient client = HttpClient.newHttpClient();

  record Reponse(int statut, JsonNode corps) {}

  private Reponse appeler(String methode, String chemin, String corps, String jeton)
      throws Exception {
    HttpRequest.Builder requete =
        HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1" + chemin))
            .header("Content-Type", "application/json")
            .method(
                methode,
                corps == null
                    ? HttpRequest.BodyPublishers.noBody()
                    : HttpRequest.BodyPublishers.ofString(corps));
    if (jeton != null) {
      requete.header("Authorization", jeton);
    }
    HttpResponse<String> r = client.send(requete.build(), HttpResponse.BodyHandlers.ofString());
    String texte = r.body();
    return new Reponse(
        r.statusCode(), texte == null || texte.isBlank() ? null : json.readTree(texte));
  }

  private static String exemple() throws Exception {
    try (InputStream in = AutorisationIT.class.getResourceAsStream("/scenarios/exemple.json")) {
      return new String(in.readAllBytes(), StandardCharsets.UTF_8);
    }
  }

  @Test
  void sans_jeton_ou_jeton_invalide_donne_401() throws Exception {
    assertThat(appeler("GET", "/scenarios", null, null).statut()).isEqualTo(401);
    assertThat(appeler("GET", "/scenarios", null, "Bearer abc").statut()).isEqualTo(401);
    assertThat(appeler("GET", "/scenarios", null, "Basic xyz").statut()).isEqualTo(401);
  }

  @Test
  void chaque_endpoint_exige_sa_permission() throws Exception {
    assertThat(appeler("POST", "/scenarios/import", exemple(), ETUDIANT).statut())
        .as("un étudiant n'importe pas de scénario")
        .isEqualTo(403);
    String scenario =
        appeler("POST", "/scenarios/import", exemple(), ENSEIGNANT).corps().get("id").asString();
    assertThat(appeler("POST", "/scenarios/" + scenario + "/publish", null, ENSEIGNANT).statut())
        .isEqualTo(200);

    assertThat(
            appeler("POST", "/simulations", "{\"scenarioId\":\"" + scenario + "\"}", ENSEIGNANT)
                .statut())
        .as("l'enseignant ne démarre pas de simulation")
        .isEqualTo(403);
    Reponse simulation =
        appeler("POST", "/simulations", "{\"scenarioId\":\"" + scenario + "\"}", ETUDIANT);
    assertThat(simulation.statut()).isEqualTo(201);
    assertThat(simulation.corps().get("studentId").asString()).isEqualTo("etudiant-dev");
    String id = simulation.corps().get("id").asString();

    assertThat(appeler("POST", "/simulations/" + id + "/advance", null, ENSEIGNANT).statut())
        .isEqualTo(403);
    assertThat(appeler("GET", "/simulations/" + id, null, ENSEIGNANT).statut()).isEqualTo(200);
  }

  @Test
  void utilisateur_inconnu_refuse_et_autre_classe_invisible() throws Exception {
    assertThat(
            appeler("GET", "/scenarios", null, JetonsDeTest.bearer("inconnu", "classe-dev"))
                .statut())
        .isEqualTo(403);

    String scenario =
        appeler("POST", "/scenarios/import", exemple(), ENSEIGNANT).corps().get("id").asString();
    String autreClasse = JetonsDeTest.bearer("enseignant-dev", "classe-autre");
    assertThat(appeler("GET", "/scenarios/" + scenario, null, autreClasse).statut()).isEqualTo(404);
    assertThat(appeler("GET", "/scenarios", null, autreClasse).corps().size()).isZero();
  }

  @Test
  void l_endpoint_de_developpement_fabrique_un_jeton_utilisable() throws Exception {
    Reponse r =
        appeler("GET", "/dev/jetons?utilisateur=etudiant-dev&organisation=classe-dev", null, null);
    assertThat(r.statut()).isEqualTo(200);
    String jeton = "Bearer " + r.corps().get("jeton").asString();
    assertThat(appeler("GET", "/scenarios", null, jeton).statut()).isEqualTo(200);
  }
}
