package fr.ece.simulation;

import static org.assertj.core.api.Assertions.assertThat;

import fr.ece.simulation.projection.repository.VuesMongo;
import fr.ece.simulation.projection.services.ProjecteurOutbox;
import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.function.Predicate;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.data.mongodb.core.query.Update;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Outbox et vues MongoDB (étape 9) : asynchrones, idempotentes, versionnées, reconstructibles. */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(
    webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties = "aspen.projection.intervalle=200ms")
class ProjectionIT {

  @LocalServerPort private int port;

  @Autowired private JsonMapper json;

  @Autowired private JdbcTemplate jdbc;

  @Autowired private ProjecteurOutbox projecteur;

  @Autowired private VuesMongo vues;

  private final HttpClient client = HttpClient.newHttpClient();

  private JsonNode appeler(String methode, String chemin, String corps, String jeton)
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
    assertThat(r.statusCode()).as(methode + " " + chemin).isLessThan(300);
    return json.readTree(r.body());
  }

  private JsonNode appeler(String methode, String chemin, String corps) throws Exception {
    return appeler(methode, chemin, corps, JetonsDeTest.pour(chemin));
  }

  private JsonNode attendre(String chemin, String jeton, Predicate<JsonNode> condition)
      throws Exception {
    for (int i = 0; i < 100; i++) {
      HttpResponse<String> r =
          client.send(
              HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1" + chemin))
                  .header("Authorization", jeton)
                  .build(),
              HttpResponse.BodyHandlers.ofString());
      if (r.statusCode() == 200) {
        JsonNode corps = json.readTree(r.body());
        if (condition.test(corps)) {
          return corps;
        }
      }
      Thread.sleep(100);
    }
    throw new AssertionError("vue non à jour : " + chemin);
  }

  @Test
  void les_vues_suivent_la_simulation_et_se_reconstruisent_a_l_identique() throws Exception {
    String contenu;
    try (InputStream in = getClass().getResourceAsStream("/scenarios/exemple.json")) {
      contenu = new String(in.readAllBytes(), StandardCharsets.UTF_8);
    }
    String scenario = appeler("POST", "/scenarios/import", contenu).get("id").asString();
    appeler("POST", "/scenarios/" + scenario + "/publish", null);
    String sim =
        appeler("POST", "/simulations", "{\"scenarioId\":\"" + scenario + "\",\"seed\":42}")
            .get("id")
            .asString();
    JsonNode etat = appeler("POST", "/simulations/" + sim + "/advance", null);
    while (etat.get("status").asString().equals("IN_PROGRESS")) {
      etat = appeler("POST", "/simulations/" + sim + "/advance", null);
    }
    int dernierJour = etat.get("currentDay").asInt();
    int total = etat.get("state").get("score").get("total").asInt();

    String etudiant = JetonsDeTest.pour("/simulations");
    JsonNode vue =
        attendre(
            "/projections/simulations/" + sim,
            etudiant,
            v -> v.get("dashboard").get("status").asString().equals("FINISHED"));
    assertThat(vue.get("dashboard").get("day").asInt()).isEqualTo(dernierJour);
    assertThat(vue.get("dashboard").get("avancementPourcent").asInt()).isEqualTo(100);
    assertThat(vue.get("dashboard").get("score").get("total").asInt()).isEqualTo(total);
    assertThat(vue.get("timeline").get("days")).hasSize(dernierJour + 1);

    String enseignant = JetonsDeTest.bearer("enseignant-dev", JetonsDeTest.CLASSE);
    JsonNode stats =
        attendre(
            "/projections/scenarios/" + scenario + "/stats",
            enseignant,
            s -> s.get("terminees").asInt() == 1);
    assertThat(stats.get("scoreMoyen").asDouble()).isEqualTo(total);
    JsonNode classe =
        attendre("/projections/class-overview", enseignant, c -> c.get("terminees").asInt() >= 1);
    assertThat(classe.get("simulations").asInt()).isGreaterThanOrEqualTo(1);

    Integer publies =
        jdbc.queryForObject(
            "select count(*) from outbox_events where aggregate_id = ?::uuid"
                + " and status = 'PUBLISHED'",
            Integer.class,
            sim);
    assertThat(publies).isEqualTo(dernierJour + 1);

    // Un événement ancien est ignoré (vérification de version avant écriture).
    assertThat(
            vues.ecrireSiPlusRecent(
                VuesMongo.TABLEAU_DE_BORD, sim, 0, new Update().set("status", "IN_PROGRESS")))
        .isFalse();

    // Reconstruction complète depuis l'Outbox : mêmes vues.
    projecteur.reconstruire();
    JsonNode reconstruite = appeler("GET", "/projections/simulations/" + sim, null, etudiant);
    assertThat(reconstruite).isEqualTo(vue);
  }
}
