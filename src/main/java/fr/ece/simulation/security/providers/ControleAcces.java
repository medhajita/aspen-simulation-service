package fr.ece.simulation.security.providers;

import fr.ece.simulation.security.services.Autorisation;
import fr.ece.simulation.security.services.ExigePermission;
import fr.ece.simulation.security.services.LecteurDeJeton;
import fr.ece.simulation.security.services.Public;
import fr.ece.simulation.security.services.Utilisateur;
import fr.ece.simulation.shared.exceptions.AccesRefuseException;
import fr.ece.simulation.shared.exceptions.NonAuthentifieException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpHeaders;
import org.springframework.stereotype.Component;
import org.springframework.web.method.HandlerMethod;
import org.springframework.web.servlet.HandlerInterceptor;
import org.springframework.web.servlet.config.annotation.InterceptorRegistry;
import org.springframework.web.servlet.config.annotation.WebMvcConfigurer;

/**
 * Contrôle d'accès de chaque endpoint {@code /api/**} : jeton (401), puis permission exigée dans la
 * portée de la classe (403). Endpoint non annoté, erreur ou exception = refus (fail closed).
 */
@Component
class ControleAcces implements HandlerInterceptor, WebMvcConfigurer {

  private static final Logger LOG = LoggerFactory.getLogger(ControleAcces.class);

  private final LecteurDeJeton lecteur;
  private final Autorisation autorisation;
  private final UtilisateurDeRequete utilisateur;

  ControleAcces(
      LecteurDeJeton lecteur, Autorisation autorisation, UtilisateurDeRequete utilisateur) {
    this.lecteur = lecteur;
    this.autorisation = autorisation;
    this.utilisateur = utilisateur;
  }

  @Override
  public void addInterceptors(InterceptorRegistry registry) {
    registry.addInterceptor(this).addPathPatterns("/api/**");
  }

  @Override
  public boolean preHandle(
      HttpServletRequest requete, HttpServletResponse reponse, Object handler) {
    if (!(handler instanceof HandlerMethod methode)) {
      return true;
    }
    if (methode.hasMethodAnnotation(Public.class)) {
      return true;
    }
    Utilisateur u =
        lecteur
            .lire(requete.getHeader(HttpHeaders.AUTHORIZATION))
            .orElseThrow(() -> new NonAuthentifieException("jeton absent ou invalide"));
    ExigePermission exige = methode.getMethodAnnotation(ExigePermission.class);
    if (exige == null) {
      throw new AccesRefuseException("endpoint sans permission déclarée");
    }
    boolean autorise;
    try {
      autorise = autorisation.autorise(u, exige.value(), u.organisationId());
    } catch (RuntimeException e) {
      LOG.warn("échec de la décision d'autorisation : {}", e.getClass().getSimpleName());
      autorise = false;
    }
    if (!autorise) {
      throw new AccesRefuseException("permission refusée : " + exige.value().code());
    }
    utilisateur.definir(u);
    return true;
  }

  @Override
  public void afterCompletion(
      HttpServletRequest requete, HttpServletResponse reponse, Object handler, Exception ex) {
    utilisateur.effacer();
  }
}
