package fr.ece.simulation.security.services;

import java.util.List;

/**
 * Port : classes de l'enseignant et comptes étudiants (nom lisible, sans table users). Les comptes
 * vivent chez le fournisseur d'identité.
 */
public interface Annuaire {

  record Membre(String id, String nom, String email, String classe) {}

  /** Classes gérées par l'utilisateur courant. */
  List<String> classes();

  /** Ajoute une classe ; renvoie la liste à jour. */
  List<String> creerClasse(String nom);

  /** Étudiants des classes de l'utilisateur courant. */
  List<Membre> etudiants();

  /** Crée un compte étudiant dans l'une des classes de l'utilisateur (mot de passe temporaire). */
  Membre creerEtudiant(String username, String email, String motDePasse, String classe);

  /** Renomme une classe de l'utilisateur et reporte le nom sur ses étudiants. */
  List<String> renommerClasse(String ancien, String nouveau);

  /** Supprime une classe vide ; refus (conflit) si elle contient des étudiants. */
  List<String> supprimerClasse(String nom);

  /** Modifie email, classe et/ou mot de passe temporaire d'un étudiant (null = inchangé). */
  Membre modifierEtudiant(String id, String email, String classe, String motDePasse);

  /** Supprime le compte d'un étudiant de l'une de ses classes. */
  void supprimerEtudiant(String id);
}
