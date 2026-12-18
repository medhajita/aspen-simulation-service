package fr.ece.simulation.security.controllers;

import fr.ece.simulation.security.services.Annuaire;
import fr.ece.simulation.security.services.ExigePermission;
import fr.ece.simulation.security.services.Permission;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Comptes de la classe de l'enseignant. */
@Tag(name = "Classe")
@RestController
@RequestMapping("/api/v1/class")
public class ClasseController {

  private final Annuaire annuaire;

  public ClasseController(Annuaire annuaire) {
    this.annuaire = annuaire;
  }

  @Operation(summary = "Étudiants de la classe (enseignant), même sans simulation")
  @ExigePermission(Permission.CLASS_READ)
  @GetMapping("/students")
  public List<Annuaire.Membre> etudiants() {
    return annuaire.etudiants();
  }
}
