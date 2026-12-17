package fr.ece.simulation.security.services;

/**
 * Port d'autorisation (CLAUDE.md §10). Portée {@code ORGANIZATION}, avec la classe comme {@code
 * scopeId}. Réponse DENY, erreur ou délai dépassé = refus (fail closed). Pas de cache en V1.
 */
public interface Autorisation {

  boolean autorise(Utilisateur utilisateur, Permission permission, String scopeId);
}
