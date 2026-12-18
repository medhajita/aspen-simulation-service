package fr.ece.simulation.security.providers;

import fr.ece.simulation.security.services.Annuaire;
import java.util.List;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

/** Annuaire de développement : l'utilisateur de test étudiant. */
@Component
@ConditionalOnProperty(name = "aspen.autorisation.mode", havingValue = "dev", matchIfMissing = true)
class AnnuaireDeDeveloppement implements Annuaire {

  @Override
  public List<Membre> etudiants() {
    return List.of(new Membre("etudiant-dev", "etudiant-dev"));
  }
}
