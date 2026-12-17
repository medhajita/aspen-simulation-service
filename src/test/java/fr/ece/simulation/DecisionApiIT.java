package fr.ece.simulation;

import static org.assertj.core.api.Assertions.assertThat;

import java.io.InputStream;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.json.JsonMapper;

/** Parcours d'une décision (étape 6) : suggestions, propositions, confirmation, idempotence. */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class DecisionApiIT {

  private static final String HS_A = "{\"type\":\"HEURES_SUPPLEMENTAIRES\",\"tacheId\":\"A\"}";

  @LocalServerPort private int port;

  @Autowired private JsonMapper json;

  @Autowired private JdbcTemplate jdbc;

  private final HttpClient client = HttpClient.newHttpClient();

  record Reponse(int statut, JsonNode corps) {}

  private Reponse appeler(String methode, String chemin, String corps, Map<String, String> entetes)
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
    entetes.forEach(requete::header);
    HttpResponse<String> r = client.send(requete.build(), HttpResponse.BodyHandlers.ofString());
    String texte = r.body();
    return new Reponse(
        r.statusCode(), texte == null || texte.isBlank() ? null : json.readTree(texte));
  }

  private Reponse appeler(String methode, String chemin, String corps) throws Exception {
    return appeler(methode, chemin, corps, Map.of());
  }

  private String simulation() throws Exception {
    String contenu;
    try (InputStream in = getClass().getResourceAsStream("/scenarios/exemple.json")) {
      contenu = new String(in.readAllBytes(), StandardCharsets.UTF_8);
    }
    String scenario = appeler("POST", "/scenarios/import", contenu).corps().get("id").asString();
    appeler("POST", "/scenarios/" + scenario + "/publish", null);
    return appeler("POST", "/simulations", "{\"scenarioId\":\"" + scenario + "\",\"seed\":42}")
        .corps()
        .get("id")
        .asString();
  }

  private Reponse proposer(String simulation, String commande) throws Exception {
    return appeler(
        "POST", "/simulations/" + simulation + "/proposals", "{\"command\":" + commande + "}");
  }

  private String propositionId(String simulation, String commande) throws Exception {
    Reponse r = proposer(simulation, commande);
    assertThat(r.statut()).isEqualTo(201);
    return r.corps().get("id").asString();
  }

  private JsonNode decisions(String simulation) throws Exception {
    return appeler("GET", "/simulations/" + simulation + "/decisions", null).corps();
  }

  @Test
  void suggestions_generees_par_le_moteur_avec_leur_cout() throws Exception {
    String sim = simulation();
    JsonNode suggestions = appeler("GET", "/simulations/" + sim + "/suggestions", null).corps();
    assertThat(suggestions.size()).isPositive();
    assertThat(suggestions.findValuesAsString("type"))
        .contains("DEMANDER_PROLONGATION", "HEURES_SUPPLEMENTAIRES", "AJOUTER_RENFORT");
    JsonNode renfort =
        suggestions
            .valueStream()
            .filter(s -> s.get("command").get("type").asString().equals("AJOUTER_RENFORT"))
            .findFirst()
            .orElseThrow();
    assertThat(renfort.get("cout").asLong()).isEqualTo(900);
  }

  @Test
  void proposer_confirmer_puis_appliquer_le_lendemain() throws Exception {
    String sim = simulation();
    Reponse proposition = proposer(sim, HS_A);
    assertThat(proposition.statut()).isEqualTo(201);
    assertThat(proposition.corps().get("status").asString()).isEqualTo("PENDING");
    assertThat(proposition.corps().get("source").asString()).isEqualTo("SUGGESTED");
    String id = proposition.corps().get("id").asString();

    Reponse decision = appeler("POST", "/proposals/" + id + "/confirm", null);
    assertThat(decision.statut()).isEqualTo(201);
    assertThat(decision.corps().get("status").asString()).isEqualTo("PENDING");
    assertThat(decision.corps().get("applyOnDay").asInt()).isEqualTo(1);
    assertThat(appeler("POST", "/proposals/" + id + "/confirm", null).statut()).isEqualTo(409);

    assertThat(proposer(sim, HS_A).statut()).as("déjà prévue pour demain").isEqualTo(422);

    Reponse jour1 = appeler("POST", "/simulations/" + sim + "/advance", null);
    assertThat(jour1.corps().get("state").get("personnes").get(0).get("fatigue").asInt())
        .isEqualTo(1);
    assertThat(decisions(sim).get(0).get("status").asString()).isEqualTo("APPLIED");
  }

  @Test
  void une_commande_invalide_donne_422() throws Exception {
    String sim = simulation();
    assertThat(proposer(sim, "{\"type\":\"INVENTEE\"}").statut()).isEqualTo(422);
    assertThat(proposer(sim, "{\"tacheId\":\"A\"}").statut()).isEqualTo(422);
    Reponse role =
        proposer(
            sim, "{\"type\":\"AFFECTER_PERSONNE\",\"personneId\":\"alice\",\"tacheId\":\"B\"}");
    assertThat(role.statut()).isEqualTo(422);
    assertThat(role.corps().get("erreurs").toString()).contains("rôle");
  }

  @Test
  void une_proposition_expiree_donne_410() throws Exception {
    String sim = simulation();
    String id = propositionId(sim, HS_A);
    jdbc.update(
        "update proposals set expires_at = now() - interval '1 minute' where id = ?::uuid", id);
    assertThat(appeler("POST", "/proposals/" + id + "/confirm", null).statut()).isEqualTo(410);
    assertThat(appeler("POST", "/proposals/" + id + "/confirm", null).statut()).isEqualTo(410);
  }

  @Test
  void confirmer_apres_un_changement_d_etat_donne_409() throws Exception {
    String sim = simulation();
    String id = propositionId(sim, HS_A);
    appeler("POST", "/simulations/" + sim + "/advance", null);
    assertThat(appeler("POST", "/proposals/" + id + "/confirm", null).statut()).isEqualTo(409);
  }

  @Test
  void annuler_une_decision_tant_que_le_jour_n_a_pas_avance() throws Exception {
    String sim = simulation();
    String decision =
        appeler("POST", "/proposals/" + propositionId(sim, HS_A) + "/confirm", null)
            .corps()
            .get("id")
            .asString();
    assertThat(appeler("DELETE", "/decisions/" + decision, null).statut()).isEqualTo(204);
    assertThat(decisions(sim).get(0).get("status").asString()).isEqualTo("CANCELLED");
    assertThat(appeler("DELETE", "/decisions/" + decision, null).statut()).isEqualTo(409);

    String autre =
        appeler(
                "POST",
                "/proposals/"
                    + propositionId(sim, "{\"type\":\"DEMANDER_PROLONGATION\"}")
                    + "/confirm",
                null)
            .corps()
            .get("id")
            .asString();
    appeler("POST", "/simulations/" + sim + "/advance", null);
    assertThat(appeler("DELETE", "/decisions/" + autre, null).statut()).isEqualTo(409);
  }

  @Test
  void idempotency_key_rejoue_la_reponse_sans_refaire_l_ecriture() throws Exception {
    String sim = simulation();
    Map<String, String> cle = Map.of("Idempotency-Key", "avance-1");
    Reponse premiere = appeler("POST", "/simulations/" + sim + "/advance", null, cle);
    Reponse seconde = appeler("POST", "/simulations/" + sim + "/advance", null, cle);
    assertThat(premiere.statut()).isEqualTo(200);
    assertThat(seconde.statut()).isEqualTo(200);
    assertThat(seconde.corps()).isEqualTo(premiere.corps());
    assertThat(appeler("GET", "/simulations/" + sim, null).corps().get("currentDay").asInt())
        .isEqualTo(1);

    Map<String, String> clePropo = Map.of("Idempotency-Key", "propo-1");
    String chemin = "/simulations/" + sim + "/proposals";
    Reponse p1 = appeler("POST", chemin, "{\"command\":" + HS_A + "}", clePropo);
    Reponse p2 = appeler("POST", chemin, "{\"command\":" + HS_A + "}", clePropo);
    assertThat(p2.corps().get("id")).isEqualTo(p1.corps().get("id"));
    Reponse autre =
        appeler("POST", chemin, "{\"command\":{\"type\":\"DEMANDER_PROLONGATION\"}}", clePropo);
    assertThat(autre.statut()).isEqualTo(422);
  }
}
