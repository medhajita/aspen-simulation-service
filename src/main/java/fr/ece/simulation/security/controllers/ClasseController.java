package fr.ece.simulation.security.controllers;

import fr.ece.simulation.security.dtos.request.ModifierEtudiantRequest;
import fr.ece.simulation.security.dtos.request.NouvelEtudiantRequest;
import fr.ece.simulation.security.dtos.request.NouvelleClasseRequest;
import fr.ece.simulation.security.services.Annuaire;
import fr.ece.simulation.security.services.ExigePermission;
import fr.ece.simulation.security.services.Permission;
import fr.ece.simulation.shared.exceptions.DonneesInvalidesException;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/** Classes de l'enseignant et comptes étudiants (le fournisseur d'identité garde les comptes). */
@Tag(name = "Classe")
@RestController
@RequestMapping("/api/v1/class")
public class ClasseController {

  private final Annuaire annuaire;

  public ClasseController(Annuaire annuaire) {
    this.annuaire = annuaire;
  }

  @Operation(summary = "Classes gérées par l'enseignant")
  @ExigePermission(Permission.CLASS_READ)
  @GetMapping("/classes")
  public List<String> classes() {
    return annuaire.classes();
  }

  @Operation(summary = "Créer une classe")
  @ExigePermission(Permission.CLASS_MANAGE)
  @PostMapping("/classes")
  @ResponseStatus(HttpStatus.CREATED)
  public List<String> creerClasse(@RequestBody NouvelleClasseRequest requete) {
    if (requete == null || requete.nom() == null || requete.nom().isBlank()) {
      throw new DonneesInvalidesException(List.of("le nom de la classe est obligatoire"));
    }
    return annuaire.creerClasse(requete.nom().trim());
  }

  @Operation(summary = "Étudiants des classes de l'enseignant, même sans simulation")
  @ExigePermission(Permission.CLASS_READ)
  @GetMapping("/students")
  public List<Annuaire.Membre> etudiants() {
    return annuaire.etudiants();
  }

  @Operation(summary = "Créer un compte étudiant dans une de ses classes")
  @ExigePermission(Permission.CLASS_MANAGE)
  @PostMapping("/students")
  @ResponseStatus(HttpStatus.CREATED)
  public Annuaire.Membre creerEtudiant(@RequestBody NouvelEtudiantRequest requete) {
    if (requete == null
        || vide(requete.username())
        || vide(requete.email())
        || vide(requete.classe())
        || requete.motDePasse() == null
        || requete.motDePasse().length() < 8) {
      throw new DonneesInvalidesException(
          List.of(
              "identifiant, email, classe et mot de passe (8 caractères minimum) sont obligatoires"));
    }
    return annuaire.creerEtudiant(
        requete.username().trim(),
        requete.email().trim(),
        requete.motDePasse(),
        requete.classe().trim());
  }

  @Operation(summary = "Renommer une classe (les étudiants suivent)")
  @ExigePermission(Permission.CLASS_MANAGE)
  @PutMapping("/classes/{nom}")
  public List<String> renommerClasse(
      @PathVariable String nom, @RequestBody NouvelleClasseRequest requete) {
    if (requete == null || vide(requete.nom())) {
      throw new DonneesInvalidesException(List.of("le nom de la classe est obligatoire"));
    }
    return annuaire.renommerClasse(nom, requete.nom().trim());
  }

  @Operation(summary = "Supprimer une classe vide (409 si elle contient des étudiants)")
  @ExigePermission(Permission.CLASS_MANAGE)
  @DeleteMapping("/classes/{nom}")
  public List<String> supprimerClasse(@PathVariable String nom) {
    return annuaire.supprimerClasse(nom);
  }

  @Operation(summary = "Modifier un étudiant : email, classe ou mot de passe temporaire")
  @ExigePermission(Permission.CLASS_MANAGE)
  @PutMapping("/students/{id}")
  public Annuaire.Membre modifierEtudiant(
      @PathVariable String id, @RequestBody ModifierEtudiantRequest requete) {
    if (requete == null
        || (requete.email() == null && requete.classe() == null && requete.motDePasse() == null)
        || (requete.email() != null && requete.email().isBlank())
        || (requete.classe() != null && requete.classe().isBlank())
        || (requete.motDePasse() != null && requete.motDePasse().length() < 8)) {
      throw new DonneesInvalidesException(
          List.of("rien à modifier, ou valeur invalide (mot de passe : 8 caractères minimum)"));
    }
    return annuaire.modifierEtudiant(
        id,
        requete.email() == null ? null : requete.email().trim(),
        requete.classe() == null ? null : requete.classe().trim(),
        requete.motDePasse());
  }

  @Operation(summary = "Supprimer le compte d'un étudiant de ses classes")
  @ExigePermission(Permission.CLASS_MANAGE)
  @DeleteMapping("/students/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void supprimerEtudiant(@PathVariable String id) {
    annuaire.supprimerEtudiant(id);
  }

  private static boolean vide(String s) {
    return s == null || s.isBlank();
  }
}
