package fr.ece.simulation.security.providers;

import fr.ece.simulation.security.services.Annuaire;
import fr.ece.simulation.security.services.UtilisateurCourant;
import fr.ece.simulation.shared.exceptions.AccesRefuseException;
import fr.ece.simulation.shared.exceptions.ConflitException;
import fr.ece.simulation.shared.exceptions.DonneesInvalidesException;
import fr.ece.simulation.shared.exceptions.ServiceIndisponibleException;
import java.util.List;
import java.util.Map;
import java.util.function.Supplier;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.ParameterizedTypeReference;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.client.SimpleClientHttpRequestFactory;
import org.springframework.stereotype.Component;
import org.springframework.web.client.HttpStatusCodeException;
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
  public List<String> classes() {
    return appeler(() ->
        base()
            .get()
            .uri(chemin("/classes"))
            .header(HttpHeaders.AUTHORIZATION, jeton())
            .retrieve()
            .body(new ParameterizedTypeReference<List<String>>() {}));
  }

  @Override
  public List<String> creerClasse(String nom) {
    return appeler(() ->
        base()
            .post()
            .uri(chemin("/classes"))
            .header(HttpHeaders.AUTHORIZATION, jeton())
            .body(Map.of("nom", nom))
            .retrieve()
            .body(new ParameterizedTypeReference<List<String>>() {}));
  }

  @Override
  public List<Membre> etudiants() {
    return appeler(() ->
        base()
            .get()
            .uri(chemin("/members"))
            .header(HttpHeaders.AUTHORIZATION, jeton())
            .retrieve()
            .body(new ParameterizedTypeReference<List<Membre>>() {}));
  }

  @Override
  public Membre creerEtudiant(String username, String email, String motDePasse, String classe) {
    return appeler(() ->
        base()
            .post()
            .uri(chemin("/members"))
            .header(HttpHeaders.AUTHORIZATION, jeton())
            .body(
                Map.of(
                    "username", username,
                    "email", email,
                    "motDePasse", motDePasse,
                    "classe", classe))
            .retrieve()
            .body(Membre.class));
  }

  // --- Interne ---------------------------------------------------------------------------

  private RestClient base() {
    return client;
  }

  private String chemin(String suite) {
    return "/api/v1/organizations/" + utilisateur.organisationId() + suite;
  }

  private String jeton() {
    return "Bearer " + utilisateur.utilisateur().jeton();
  }

  /** Traduit les refus du Security Service ; toute autre erreur donne 503. */
  private <T> T appeler(Supplier<T> action) {
    try {
      return action.get();
    } catch (HttpStatusCodeException e) {
      HttpStatus statut = HttpStatus.resolve(e.getStatusCode().value());
      if (statut == HttpStatus.CONFLICT) {
        throw new ConflitException("identifiant ou email déjà utilisé");
      }
      if (statut == HttpStatus.UNPROCESSABLE_CONTENT || statut == HttpStatus.BAD_REQUEST) {
        throw new DonneesInvalidesException(List.of("données refusées par le service d'identité"));
      }
      if (statut == HttpStatus.FORBIDDEN) {
        throw new AccesRefuseException("action refusée par le service d'identité");
      }
      LOG.warn("annuaire en erreur : {}", e.getStatusCode());
      throw new ServiceIndisponibleException("annuaire de la classe indisponible");
    } catch (RuntimeException e) {
      LOG.warn("annuaire indisponible : {}", e.getClass().getSimpleName());
      throw new ServiceIndisponibleException("annuaire de la classe indisponible");
    }
  }
}
