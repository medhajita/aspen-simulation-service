package fr.ece.simulation;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.UUID;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** API des simulations (étape 5) : démarrage, advance, jours, score, rejeu. */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class SimulationApiIT {

  @LocalServerPort private int port;

  @Autowired private JsonMapper json;

  @Autowired private JdbcTemplate jdbc;

  private final HttpClient client = HttpClient.newHttpClient();

  record Reponse(int statut, String etag, JsonNode corps) {}

  private Reponse appeler(String methode, String chemin, String corps, String ifMatch)
      throws Exception {
    HttpRequest.Builder requete =
        HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/api/v1" + chemin))
            .header("Content-Type", "application/json")
            .header("Authorization", JetonsDeTest.pour(chemin))
            .method(
                methode,
                corps == null
                    ? HttpRequest.BodyPublishers.noBody()
                    : HttpRequest.BodyPublishers.ofString(corps));
    if (ifMatch != null) {
      requete.header("If-Match", ifMatch);
    }
    HttpResponse<String> r = client.send(requete.build(), HttpResponse.BodyHandlers.ofString());
    String texte = r.body();
    return new Reponse(
        r.statusCode(),
        r.headers().firstValue("ETag").orElse(null),
        texte == null || texte.isBlank() ? null : json.readTree(texte));
  }

  private Reponse appeler(String methode, String chemin, String corps) throws Exception {
    return appeler(methode, chemin, corps, null);
  }

  private String scenarioImporte() throws Exception {
    String contenu;
    try (InputStream in = getClass().getResourceAsStream("/scenarios/exemple.json")) {
      contenu = new String(in.readAllBytes(), StandardCharsets.UTF_8);
    }
    return appeler("POST", "/scenarios/import", contenu).corps().get("id").asString();
  }

  private String scenarioPublie() throws Exception {
    String id = scenarioImporte();
    assertThat(appeler("POST", "/scenarios/" + id + "/publish", null).statut()).isEqualTo(200);
    return id;
  }

  private String demarrer(String scenarioId, long graine) throws Exception {
    Reponse r =
        appeler(
            "POST",
            "/simulations",
            "{\"scenarioId\":\"" + scenarioId + "\",\"seed\":" + graine + "}");
    assertThat(r.statut()).isEqualTo(201);
    return r.corps().get("id").asString();
  }

  /** Insère une décision confirmée (en attendant l'API des propositions, étape 6). */
  private UUID decisionConfirmee(String simulationId, String commande, int jour) {
    UUID proposition =
        jdbc.queryForObject(
            "insert into proposals (simulation_id, source, command, expected_state_version,"
                + " status, expires_at) values (?::uuid, 'SUGGESTED', ?::jsonb, 0, 'CONFIRMED',"
                + " now()) returning id",
            UUID.class,
            simulationId,
            commande);
    return jdbc.queryForObject(
        "insert into decisions (simulation_id, proposal_id, command, apply_on_day, status)"
            + " values (?::uuid, ?, ?::jsonb, ?, 'PENDING') returning id",
        UUID.class,
        simulationId,
        proposition,
        commande,
        jour);
  }

  private String statutDecision(UUID id) {
    return jdbc.queryForObject("select status from decisions where id = ?", String.class, id);
  }

  @Test
  void demarrer_exige_un_scenario_publie_et_cache_la_graine() throws Exception {
    String brouillon = scenarioImporte();
    assertThat(appeler("POST", "/simulations", "{\"scenarioId\":\"" + brouillon + "\"}").statut())
        .isEqualTo(409);

    Reponse r = appeler("POST", "/simulations", "{\"scenarioId\":\"" + scenarioPublie() + "\"}");
    assertThat(r.statut()).isEqualTo(201);
    assertThat(r.etag()).isEqualTo("\"0\"");
    assertThat(r.corps().get("currentDay").asInt()).isZero();
    assertThat(r.corps().get("status").asString()).isEqualTo("IN_PROGRESS");
    assertThat(r.corps().get("engineVersion").asString()).isEqualTo("1.0.0");
    assertThat(r.corps().has("seed")).isFalse();
    assertThat(r.corps().get("state").get("taches")).hasSize(4);
  }

  @Test
  void lister_renvoie_mes_simulations_avec_le_titre_du_scenario() throws Exception {
    String id = demarrer(scenarioPublie(), 7);

    Reponse r = appeler("GET", "/simulations", null);

    assertThat(r.statut()).isEqualTo(200);
    JsonNode moi = null;
    for (JsonNode s : r.corps()) {
      if (s.get("id").asString().equals(id)) {
        moi = s;
      }
    }
    assertThat(moi).isNotNull();
    assertThat(moi.get("scenarioTitle").asString()).isEqualTo("Site web");
    assertThat(moi.get("status").asString()).isEqualTo("IN_PROGRESS");
    assertThat(moi.get("currentDay").asInt()).isZero();
    assertThat(moi.has("seed")).isFalse();
  }

  @Test
  void classe_liste_les_simulations_de_la_classe_avec_le_score_des_terminees() throws Exception {
    String id = demarrer(scenarioPublie(), 7);
    Reponse r = appeler("GET", "/simulations/class", null);
    assertThat(r.statut()).isEqualTo(200);
    JsonNode moi = null;
    for (JsonNode s : r.corps()) {
      if (s.get("id").asString().equals(id)) {
        moi = s;
      }
    }
    assertThat(moi).isNotNull();
    assertThat(moi.get("studentId").asString()).isNotBlank();
    assertThat(moi.get("scenarioId").isNull()).isFalse();
    assertThat(moi.get("score").isNull()).isTrue();
  }

  @Test
  void annuaire_de_la_classe_reserve_a_l_enseignant() throws Exception {
    Reponse r = appeler("GET", "/class/students", null);
    assertThat(r.statut()).isEqualTo(200);
    assertThat(r.corps().get(0).get("nom").asString()).isNotBlank();
  }

  @Test
  void modifier_ou_supprimer_classe_et_etudiant_valide_puis_depend_de_l_annuaire()
      throws Exception {
    // Données invalides : 422 avant tout appel à l'annuaire.
    assertThat(appeler("PUT", "/class/students/x", "{}").statut()).isEqualTo(422);
    assertThat(appeler("PUT", "/class/students/x", "{\"motDePasse\":\"court\"}").statut())
        .isEqualTo(422);
    assertThat(appeler("PUT", "/class/classes/A", "{\"nom\":\" \"}").statut()).isEqualTo(422);
    // Annuaire de développement : lecture seule, donc 503 (jamais un faux succès).
    assertThat(appeler("DELETE", "/class/students/x", null).statut()).isEqualTo(503);
    assertThat(appeler("DELETE", "/class/classes/A", null).statut()).isEqualTo(503);
  }

  @Test
  void supprimer_un_scenario_seulement_sans_simulation() throws Exception {
    String libre = scenarioPublie();
    assertThat(appeler("DELETE", "/scenarios/" + libre, null).statut()).isEqualTo(204);
    assertThat(appeler("GET", "/scenarios/" + libre, null).statut()).isEqualTo(404);

    String utilise = scenarioPublie();
    demarrer(utilise, 3);
    assertThat(appeler("DELETE", "/scenarios/" + utilise, null).statut()).isEqualTo(409);
    assertThat(appeler("GET", "/scenarios/" + utilise, null).statut()).isEqualTo(200);
  }

  @Test
  void avancer_jusqu_a_la_fin_puis_score_et_rejeu() throws Exception {
    String id = demarrer(scenarioPublie(), 42);
    assertThat(appeler("GET", "/simulations/" + id + "/score", null).statut()).isEqualTo(409);

    Reponse r = appeler("POST", "/simulations/" + id + "/advance", null, "\"0\"");
    assertThat(r.statut()).isEqualTo(200);
    assertThat(r.etag()).isEqualTo("\"1\"");
    assertThat(r.corps().get("currentDay").asInt()).isEqualTo(1);
    while (r.corps().get("status").asString().equals("IN_PROGRESS")) {
      r = appeler("POST", "/simulations/" + id + "/advance", null);
      assertThat(r.statut()).isEqualTo(200);
    }
    int dernierJour = r.corps().get("currentDay").asInt();
    assertThat(appeler("POST", "/simulations/" + id + "/advance", null).statut()).isEqualTo(409);

    Reponse score = appeler("GET", "/simulations/" + id + "/score", null);
    assertThat(score.statut()).isEqualTo(200);
    assertThat(score.corps().get("total").asInt()).isBetween(0, 100);

    Reponse jour = appeler("GET", "/simulations/" + id + "/days/" + dernierJour, null);
    assertThat(jour.corps().get("state").get("termine").asBoolean()).isTrue();
    assertThat(appeler("GET", "/simulations/" + id + "/days/" + (dernierJour + 1), null).statut())
        .isEqualTo(404);

    Reponse rejeu = appeler("POST", "/simulations/" + id + "/replay", null);
    assertThat(rejeu.corps().get("identique").asBoolean()).isTrue();
    assertThat(rejeu.corps().get("joursVerifies").asInt()).isEqualTo(dernierJour + 1);
  }

  @Test
  void if_match_perime_donne_409() throws Exception {
    String id = demarrer(scenarioPublie(), 7);
    assertThat(appeler("POST", "/simulations/" + id + "/advance", null, "\"0\"").statut())
        .isEqualTo(200);
    assertThat(appeler("POST", "/simulations/" + id + "/advance", null, "\"0\"").statut())
        .isEqualTo(409);
  }

  @Test
  void les_decisions_confirmees_s_appliquent_et_le_rejeu_les_reprend() throws Exception {
    String id = demarrer(scenarioPublie(), 42);
    UUID valide =
        decisionConfirmee(id, "{\"type\":\"HEURES_SUPPLEMENTAIRES\",\"tacheId\":\"A\"}", 1);
    UUID impossible = decisionConfirmee(id, "{\"type\":\"AJOUTER_RENFORT\",\"tacheId\":\"Z\"}", 1);

    Reponse r = appeler("POST", "/simulations/" + id + "/advance", null);
    assertThat(r.statut()).isEqualTo(200);
    assertThat(statutDecision(valide)).isEqualTo("APPLIED");
    assertThat(statutDecision(impossible)).isEqualTo("CANCELLED");
    JsonNode alice = r.corps().get("state").get("personnes").get(0);
    assertThat(alice.get("fatigue").asInt()).isEqualTo(1);

    appeler("POST", "/simulations/" + id + "/advance", null);
    assertThat(
            appeler("POST", "/simulations/" + id + "/replay", null)
                .corps()
                .get("identique")
                .asBoolean())
        .isTrue();
  }

  @Test
  void meme_scenario_meme_graine_meme_resultat_par_l_api() throws Exception {
    String scenario = scenarioPublie();
    String a = demarrer(scenario, 123);
    String b = demarrer(scenario, 123);
    JsonNode etatA = null;
    JsonNode etatB = null;
    for (int i = 0; i < 5; i++) {
      etatA = appeler("POST", "/simulations/" + a + "/advance", null).corps().get("state");
      etatB = appeler("POST", "/simulations/" + b + "/advance", null).corps().get("state");
    }
    assertThat(etatB).isEqualTo(etatA);
  }

  @Test
  void une_simulation_inconnue_donne_404() throws Exception {
    assertThat(appeler("GET", "/simulations/00000000-0000-0000-0000-000000000000", null).statut())
        .isEqualTo(404);
  }
}
