package fr.ece.simulation.security.providers;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.header;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.jsonPath;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.method;
import static org.springframework.test.web.client.match.MockRestRequestMatchers.requestTo;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withServerError;
import static org.springframework.test.web.client.response.MockRestResponseCreators.withSuccess;

import fr.ece.simulation.security.services.Permission;
import fr.ece.simulation.security.services.Utilisateur;
import org.junit.jupiter.api.Test;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.test.web.client.MockRestServiceServer;
import org.springframework.web.client.RestClient;

class AutorisationSecurityServiceTest {

  private static final Utilisateur U = new Utilisateur("u1", "classe-1", "jeton.signe.xyz");

  private final RestClient.Builder builder = RestClient.builder().baseUrl("http://security");
  private final MockRestServiceServer serveur = MockRestServiceServer.bindTo(builder).build();
  private final AutorisationSecurityService autorisation =
      new AutorisationSecurityService(builder.build());

  @Test
  void allow_autorise_et_le_jeton_de_l_utilisateur_est_transmis_tel_quel() {
    serveur
        .expect(requestTo("http://security/api/v1/authorization/decisions"))
        .andExpect(method(HttpMethod.POST))
        .andExpect(header("Authorization", "Bearer jeton.signe.xyz"))
        .andExpect(jsonPath("$.permission").value("simulation.start"))
        .andExpect(jsonPath("$.scopeType").value("ORGANIZATION"))
        .andExpect(jsonPath("$.scopeId").value("classe-1"))
        .andRespond(withSuccess("{\"decision\":\"ALLOW\"}", MediaType.APPLICATION_JSON));

    assertThat(autorisation.autorise(U, Permission.SIMULATION_START, "classe-1")).isTrue();
    serveur.verify();
  }

  @Test
  void deny_refuse() {
    serveur
        .expect(requestTo("http://security/api/v1/authorization/decisions"))
        .andRespond(withSuccess("{\"decision\":\"DENY\"}", MediaType.APPLICATION_JSON));

    assertThat(autorisation.autorise(U, Permission.SIMULATION_START, "classe-1")).isFalse();
  }

  @Test
  void une_erreur_du_service_refuse() {
    serveur
        .expect(requestTo("http://security/api/v1/authorization/decisions"))
        .andRespond(withServerError());

    assertThat(autorisation.autorise(U, Permission.SIMULATION_START, "classe-1")).isFalse();
  }

  @Test
  void une_reponse_illisible_ou_inconnue_refuse() {
    serveur
        .expect(requestTo("http://security/api/v1/authorization/decisions"))
        .andRespond(withSuccess("n'importe quoi", MediaType.TEXT_PLAIN));

    assertThat(autorisation.autorise(U, Permission.SIMULATION_START, "classe-1")).isFalse();
  }
}
