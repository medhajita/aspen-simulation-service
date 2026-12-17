package fr.ece.simulation.security.services;

/** Utilisateur de la requête en cours (CLAUDE.md §10). */
public interface UtilisateurCourant {

  /**
   * @throws fr.ece.simulation.shared.exceptions.NonAuthentifieException hors requête authentifiée
   */
  Utilisateur utilisateur();

  default String id() {
    return utilisateur().id();
  }

  default String organisationId() {
    return utilisateur().organisationId();
  }

  /** Reporte l'utilisateur courant sur une tâche exécutée dans un autre thread (file IA). */
  Runnable lier(Runnable action);
}
