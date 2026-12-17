package fr.ece.simulation.projection.controllers;

import fr.ece.simulation.projection.repository.VuesMongo;
import fr.ece.simulation.security.services.ExigePermission;
import fr.ece.simulation.security.services.Permission;
import fr.ece.simulation.security.services.UtilisateurCourant;
import fr.ece.simulation.shared.exceptions.RessourceIntrouvableException;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.Map;
import java.util.UUID;
import org.bson.Document;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Lecture des vues MongoDB (éventuellement en retard de quelques secondes sur PostgreSQL). */
@Tag(name = "Vues")
@RestController
@RequestMapping("/api/v1/projections")
public class VueController {

  private final VuesMongo vues;
  private final UtilisateurCourant utilisateur;

  public VueController(VuesMongo vues, UtilisateurCourant utilisateur) {
    this.vues = vues;
    this.utilisateur = utilisateur;
  }

  @Operation(summary = "Tableau de bord et chronologie d'une simulation")
  @ExigePermission(Permission.SIMULATION_READ)
  @GetMapping("/simulations/{id}")
  public Map<String, Document> simulation(@PathVariable UUID id) {
    Document tableau = deLaClasse(VuesMongo.TABLEAU_DE_BORD, id.toString());
    Document chronologie = vues.parId(VuesMongo.CHRONOLOGIE, id.toString()).orElse(new Document());
    return Map.of("dashboard", tableau, "timeline", chronologie);
  }

  @Operation(summary = "Vue d'ensemble de la classe de l'enseignant")
  @ExigePermission(Permission.CLASS_READ)
  @GetMapping("/class-overview")
  public Document classe() {
    return vues.parId(VuesMongo.CLASSE, utilisateur.organisationId())
        .orElse(new Document("simulations", 0));
  }

  @Operation(summary = "Statistiques d'un scénario")
  @ExigePermission(Permission.SCENARIO_READ)
  @GetMapping("/scenarios/{id}/stats")
  public Document scenario(@PathVariable UUID id) {
    return deLaClasse(VuesMongo.STATS_SCENARIO, id.toString());
  }

  private Document deLaClasse(String collection, String id) {
    return vues.parId(collection, id)
        .filter(d -> utilisateur.organisationId().equals(d.getString("organizationId")))
        .orElseThrow(() -> new RessourceIntrouvableException("vue introuvable : " + id));
  }
}
