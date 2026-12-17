package fr.ece.simulation;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.MethodOrderer;
import org.junit.jupiter.api.Order;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.TestMethodOrder;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Interprétations IA (étape 7) avec IASimulee : jamais d'IA réelle en CI (CLAUDE.md §13). */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(
    webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT,
    properties =
        "aspen.dev.utilisateurs.etudiant-ia=simulation.start,simulation.read,decision.confirm,"
            + "ai.interpret")
@TestMethodOrder(MethodOrderer.OrderAnnotation.class)
class InterpretationApiIT {

  @LocalServerPort private int port;

  @Autowired private JsonMapper json;

  @Autowired private JdbcTemplate jdbc;

  private final HttpClient client = HttpClient.newHttpClient();

  record Reponse(int statut, JsonNode corps) {}

  private Reponse appeler(String methode, String chemin, String corps) throws Exception {
    HttpRequest requete =
        HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1" + chemin))
            .header("Content-Type", "application/json")
            .header("Authorization", JetonsDeTest.pour(chemin, "etudiant-ia"))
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

  private String simulation() throws Exception {
    String contenu;
    try (InputStream in = getClass().getResourceAsStream("/scenarios/exemple.json")) {
      contenu = new String(in.readAllBytes(), StandardCharsets.UTF_8);
    }
    String scenario = appeler("POST", "/scenarios/import", contenu).corps().get("id").asString();
    appeler("POST", "/scenarios/" + scenario + "/publish", null);
    return appeler("POST", "/simulations", "{\"scenarioId\":\"" + scenario + "\",\"seed\":1}")
        .corps()
        .get("id")
        .asString();
  }

  private Reponse soumettre(String simulation, String texte) throws Exception {
    return appeler(
        "POST",
        "/ai/interpretations",
        json.writeValueAsString(
            json.createObjectNode().put("simulationId", simulation).put("text", texte)));
  }

  /** Soumet puis interroge le job jusqu'à la fin, comme le frontend. */
  private JsonNode interpreter(String simulation, String texte) throws Exception {
    Reponse accepte = soumettre(simulation, texte);
    assertThat(accepte.statut()).isEqualTo(202);
    String job = accepte.corps().get("jobId").asString();
    for (int i = 0; i < 100; i++) {
      JsonNode etat = appeler("GET", "/ai/interpretations/" + job, null).corps();
      String statut = etat.get("status").asString();
      if (statut.equals("SUCCEEDED") || statut.equals("FAILED")) {
        return etat;
      }
      Thread.sleep(100);
    }
    throw new AssertionError("job IA non terminé");
  }

  @Test
  @Order(1)
  void un_texte_compris_devient_une_proposition_confirmable() throws Exception {
    String sim = simulation();
    JsonNode job = interpreter(sim, "Je veux des heures sup sur la tâche A");
    assertThat(job.get("status").asString()).isEqualTo("SUCCEEDED");
    assertThat(job.get("attempts").asInt()).isEqualTo(1);
    JsonNode proposition = job.get("result").get("proposal");
    assertThat(proposition.get("source").asString()).isEqualTo("FREE_TEXT");
    assertThat(proposition.get("originalText").asString()).contains("heures sup");
    assertThat(proposition.get("command").get("type").asString())
        .isEqualTo("HEURES_SUPPLEMENTAIRES");

    Reponse decision =
        appeler("POST", "/proposals/" + proposition.get("id").asString() + "/confirm", null);
    assertThat(decision.statut()).isEqualTo(201);
    assertThat(decision.corps().get("applyOnDay").asInt()).isEqualTo(1);
  }

  @Test
  @Order(2)
  void un_texte_incompris_echoue_en_422() throws Exception {
    JsonNode job = interpreter(simulation(), "bonjour, ça va ?");
    assertThat(job.get("status").asString()).isEqualTo("FAILED");
    assertThat(job.get("result").get("error").get("code").asInt()).isEqualTo(422);
  }

  @Test
  @Order(3)
  void une_commande_invalide_n_est_jamais_corrigee() throws Exception {
    JsonNode job = interpreter(simulation(), "affecter alice à B");
    assertThat(job.get("status").asString()).isEqualTo("FAILED");
    JsonNode erreur = job.get("result").get("error");
    assertThat(erreur.get("code").asInt()).isEqualTo(422);
    assertThat(erreur.get("details").toString()).contains("rôle");
  }

  @Test
  @Order(4)
  void le_texte_est_limite_a_500_caracteres() throws Exception {
    String sim = simulation();
    assertThat(soumettre(sim, "a".repeat(501)).statut()).isEqualTo(422);
    assertThat(soumettre(sim, "   ").statut()).isEqualTo(422);
  }

  @Test
  @Order(99)
  void quota_une_requete_active_et_dix_par_heure() throws Exception {
    String sim = simulation();
    jdbc.update(
        "insert into ai_jobs (simulation_id, student_id, input_text, status, attempts)"
            + " values (?::uuid, 'etudiant-ia', 'x', 'QUEUED', 0)",
        sim);
    assertThat(soumettre(sim, "demander une prolongation").statut()).isEqualTo(429);
    jdbc.update("update ai_jobs set status = 'FAILED' where student_id = 'etudiant-ia'");

    Integer deja =
        jdbc.queryForObject(
            "select count(*) from ai_jobs where student_id = 'etudiant-ia'", Integer.class);
    for (int i = deja; i < 10; i++) {
      jdbc.update(
          "insert into ai_jobs (simulation_id, student_id, input_text, status, attempts)"
              + " values (?::uuid, 'etudiant-ia', 'x', 'FAILED', 1)",
          sim);
    }
    Reponse refus = soumettre(sim, "demander une prolongation");
    assertThat(refus.statut()).isEqualTo(429);
  }
}
