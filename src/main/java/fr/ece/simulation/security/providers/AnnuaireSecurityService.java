package fr.ece.simulation.security.providers;

import fr.ece.simulation.security.services.Annuaire;
import fr.ece.simulation.security.services.UtilisateurCourant;
import fr.ece.simulation.shared.exceptions.ServiceIndisponibleException;
import java.util.List;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpHeaders;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.RestClient;

/** Annuaire d'intégration : le Security Service, avec le JWT de l'utilisateur transmis tel quel. */
@Component
@ConditionalOnProperty(name = "aspen.autorisation.mode", havingValue = "integration")
class AnnuaireSecurityService implements Annuaire {

  private static final Logger LOG = LoggerFactory.getLogger(AnnuaireSecurityService.class);

  private final RestClient client;
  private final UtilisateurCourant utilisateur;

  @Autowired
  AnnuaireSecurityService(
      SecuriteProperties config, RestClient.Builder builder, UtilisateurCourant utilisateur) {
    SimpleClientHttpRequestFactory fabrique = new SimpleClientHttpRequestFactory();
    fabrique.setConnectTimeout(config.securityService().delaiConnexion());
    fabrique.setReadTimeout(config.securityService().delaiReponse());
    this.client = builder.baseUrl(config.securityService().url()).requestFactory(fabrique).build();
    this.utilisateur = utilisateur;
  }

  @Override
  public List<Membre> etudiants() {
    try {
      return client
          .get()
          .uri("/api/v1/organizations/{classe}/members", utilisateur.organisationId())
          .header(HttpHeaders.AUTHORIZATION, "Bearer " + utilisateur.utilisateur().jeton())
          .retrieve()
          .body(new ParameterizedTypeReference<List<Membre>>() {});
    } catch (RuntimeException e) {
      LOG.warn("annuaire indisponible : {}", e.getClass().getSimpleName());
      throw new ServiceIndisponibleException("annuaire de la classe indisponible");
    }
  }
}
