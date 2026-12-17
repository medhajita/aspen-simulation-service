package fr.ece.simulation.shared.web;

import fr.ece.simulation.shared.exceptions.AccesRefuseException;
import fr.ece.simulation.shared.exceptions.ConflitException;
import fr.ece.simulation.shared.exceptions.DonneesInvalidesException;
import fr.ece.simulation.shared.exceptions.ExpireException;
import fr.ece.simulation.shared.exceptions.NonAuthentifieException;
import fr.ece.simulation.shared.exceptions.QuotaDepasseException;
import fr.ece.simulation.shared.exceptions.RessourceIntrouvableException;
import fr.ece.simulation.shared.exceptions.ServiceIndisponibleException;
import java.util.List;
import org.springframework.core.NestedExceptionUtils;
import org.springframework.dao.DuplicateKeyException;
import org.springframework.dao.OptimisticLockingFailureException;
import org.springframework.http.HttpStatus;
import org.springframework.http.ProblemDetail;
import org.springframework.http.converter.HttpMessageNotReadableException;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.bind.annotation.RestControllerAdvice;

/** Traduit les exceptions métier en réponses RFC 9457 (ProblemDetail). */
@RestControllerAdvice
public class GestionnaireErreurs {

  @ExceptionHandler(NonAuthentifieException.class)
  ProblemDetail nonAuthentifie(NonAuthentifieException e) {
    return ProblemDetail.forStatusAndDetail(HttpStatus.UNAUTHORIZED, e.getMessage());
  }

  @ExceptionHandler(AccesRefuseException.class)
  ProblemDetail refuse(AccesRefuseException e) {
    return ProblemDetail.forStatusAndDetail(HttpStatus.FORBIDDEN, e.getMessage());
  }

  @ExceptionHandler(RessourceIntrouvableException.class)
  ProblemDetail introuvable(RessourceIntrouvableException e) {
    return ProblemDetail.forStatusAndDetail(HttpStatus.NOT_FOUND, e.getMessage());
  }

  @ExceptionHandler(ExpireException.class)
  ProblemDetail expire(ExpireException e) {
    return ProblemDetail.forStatusAndDetail(HttpStatus.GONE, e.getMessage());
  }

  @ExceptionHandler(QuotaDepasseException.class)
  ProblemDetail quota(QuotaDepasseException e) {
    return ProblemDetail.forStatusAndDetail(HttpStatus.TOO_MANY_REQUESTS, e.getMessage());
  }

  @ExceptionHandler(ServiceIndisponibleException.class)
  ProblemDetail indisponible(ServiceIndisponibleException e) {
    return ProblemDetail.forStatusAndDetail(HttpStatus.SERVICE_UNAVAILABLE, e.getMessage());
  }

  @ExceptionHandler(ConflitException.class)
  ProblemDetail conflit(ConflitException e) {
    return ProblemDetail.forStatusAndDetail(HttpStatus.CONFLICT, e.getMessage());
  }

  /** Écriture concurrente : la version de l'état a changé entre-temps. */
  @ExceptionHandler({OptimisticLockingFailureException.class, DuplicateKeyException.class})
  ProblemDetail versionChangee(RuntimeException e) {
    return ProblemDetail.forStatusAndDetail(
        HttpStatus.CONFLICT, "l'état a changé entre-temps, rechargez-le");
  }

  @ExceptionHandler(DonneesInvalidesException.class)
  ProblemDetail invalide(DonneesInvalidesException e) {
    return invalide(e.erreurs());
  }

  /**
   * JSON illisible, ou refusé par les constructeurs des records (champ manquant, valeur hors
   * bornes).
   */
  @ExceptionHandler(HttpMessageNotReadableException.class)
  ProblemDetail illisible(HttpMessageNotReadableException e) {
    return invalide(List.of(NestedExceptionUtils.getMostSpecificCause(e).getMessage()));
  }

  private static ProblemDetail invalide(List<String> erreurs) {
    ProblemDetail probleme =
        ProblemDetail.forStatusAndDetail(HttpStatus.UNPROCESSABLE_CONTENT, "données invalides");
    probleme.setProperty("erreurs", erreurs);
    return probleme;
  }
}
