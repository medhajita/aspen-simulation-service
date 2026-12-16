package fr.ece.simulation;

import static org.assertj.core.api.Assertions.assertThat;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import org.bson.Document;
import org.flywaydb.core.Flyway;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.data.mongodb.core.MongoTemplate;
import org.springframework.jdbc.core.JdbcTemplate;

/** Démarre l'application complète sur des bases PostgreSQL et MongoDB jetables. */
@Import(TestcontainersConfiguration.class)
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
class SimulationApplicationIT {

  @LocalServerPort private int port;

  @Autowired private JdbcTemplate jdbcTemplate;

  @Autowired private MongoTemplate mongoTemplate;

  @Autowired private Flyway flyway;

  @Test
  void postgresql_est_joignable_et_flyway_est_configure() {
    assertThat(jdbcTemplate.queryForObject("select 1", Integer.class)).isEqualTo(1);
    assertThat(flyway.info()).isNotNull();
  }

  @Test
  void mongodb_est_joignable() {
    Document reponse = mongoTemplate.getDb().runCommand(new Document("ping", 1));
    assertThat(reponse.get("ok")).isIn(1, 1.0);
  }

  @Test
  void la_documentation_openapi_est_exposee() throws Exception {
    try (HttpClient client = HttpClient.newHttpClient()) {
      HttpResponse<String> reponse =
          client.send(
              HttpRequest.newBuilder(URI.create("http://localhost:" + port + "/v3/api-docs"))
                  .build(),
              HttpResponse.BodyHandlers.ofString());

      assertThat(reponse.statusCode()).isEqualTo(200);
      assertThat(reponse.body()).contains("\"openapi\"");
    }
  }
}
