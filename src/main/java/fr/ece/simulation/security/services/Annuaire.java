package fr.ece.simulation.security.services;

import java.util.List;

/**
 * Port : comptes étudiants de la classe de l'utilisateur courant (nom lisible, sans table users).
 */
public interface Annuaire {

  record Membre(String id, String nom) {}

  List<Membre> etudiants();
}
