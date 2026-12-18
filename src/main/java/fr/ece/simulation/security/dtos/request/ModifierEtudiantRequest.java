package fr.ece.simulation.security.dtos.request;

/** Champs à modifier (null = inchangé). Le mot de passe est temporaire et ne s'affiche jamais. */
public record ModifierEtudiantRequest(String email, String classe, String motDePasse) {

  @Override
  public String toString() {
    return "ModifierEtudiantRequest[email=" + email + ", classe=" + classe + ", motDePasse=***]";
  }
}
