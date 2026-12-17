package fr.ece.simulation.security.services;

/**
 * Utilisateur de la requête en cours : {@code sub} du JWT et classe ({@code organization_id}).
 * L'implémentation réelle arrive avec le port d'autorisation (CLAUDE.md §10, étape 8).
 */
public interface UtilisateurCourant {

  String id();

  String organisationId();
}
