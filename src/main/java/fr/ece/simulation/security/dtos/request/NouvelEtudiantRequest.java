package fr.ece.simulation.security.dtos.request;

/** Création d'un compte étudiant : le mot de passe est temporaire (changé à la 1re connexion). */
public record NouvelEtudiantRequest(
    String username, String email, String motDePasse, String classe) {

  @Override
  public String toString() {
    return "NouvelEtudiantRequest[username=" + username + ", classe=" + classe + "]";
  }
}
