package fr.ece.simulation.security.providers;

import fr.ece.simulation.security.services.Annuaire;
import fr.ece.simulation.shared.exceptions.ServiceIndisponibleException;
import java.util.List;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

/** Annuaire de développement : une classe et l'utilisateur de test étudiant, lecture seule. */
@Component
@ConditionalOnProperty(name = "aspen.autorisation.mode", havingValue = "dev", matchIfMissing = true)
class AnnuaireDeDeveloppement implements Annuaire {

  private static final String CLASSE = "classe-dev";

  @Override
  public List<String> classes() {
    return List.of(CLASSE);
  }

  @Override
  public List<String> creerClasse(String nom) {
    throw new ServiceIndisponibleException("création de classe indisponible en mode dev");
  }

  @Override
  public List<Membre> etudiants() {
    return List.of(new Membre("etudiant-dev", "etudiant-dev", null, CLASSE));
  }

  @Override
  public Membre creerEtudiant(String username, String email, String motDePasse, String classe) {
    throw new ServiceIndisponibleException("création de compte indisponible en mode dev");
  }

  @Override
  public List<String> renommerClasse(String ancien, String nouveau) {
    throw new ServiceIndisponibleException("modification de classe indisponible en mode dev");
  }

  @Override
  public List<String> supprimerClasse(String nom) {
    throw new ServiceIndisponibleException("suppression de classe indisponible en mode dev");
  }

  @Override
  public Membre modifierEtudiant(String id, String email, String classe, String motDePasse) {
    throw new ServiceIndisponibleException("modification de compte indisponible en mode dev");
  }

  @Override
  public void supprimerEtudiant(String id) {
    throw new ServiceIndisponibleException("suppression de compte indisponible en mode dev");
  }
}
