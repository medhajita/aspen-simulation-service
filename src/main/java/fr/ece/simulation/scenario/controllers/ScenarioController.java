package fr.ece.simulation.scenario.controllers;

import fr.ece.simulation.engine.ContenuScenario;
import fr.ece.simulation.scenario.dtos.request.CreerScenarioRequest;
import fr.ece.simulation.scenario.dtos.request.ImportPmsRequest;
import fr.ece.simulation.scenario.dtos.request.ModifierScenarioRequest;
import fr.ece.simulation.scenario.dtos.response.ImportPmsResponse;
import fr.ece.simulation.scenario.dtos.response.ScenarioResponse;
import fr.ece.simulation.scenario.services.ScenarioService;
import fr.ece.simulation.security.services.ExigePermission;
import fr.ece.simulation.security.services.Permission;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import java.util.UUID;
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

@Tag(name = "Scénarios")
@RestController
@RequestMapping("/api/v1/scenarios")
public class ScenarioController {

  private final ScenarioService service;

  public ScenarioController(ScenarioService service) {
    this.service = service;
  }

  @Operation(summary = "Créer un scénario (brouillon, version 1)")
  @ExigePermission(Permission.SCENARIO_CREATE)
  @PostMapping
  @ResponseStatus(HttpStatus.CREATED)
  public ScenarioResponse creer(@RequestBody CreerScenarioRequest requete) {
    return service.creer(requete);
  }

  @Operation(summary = "Importer un scénario depuis un fichier JSON (brouillon, version 1)")
  @ExigePermission(Permission.SCENARIO_IMPORT)
  @PostMapping("/import")
  @ResponseStatus(HttpStatus.CREATED)
  public ScenarioResponse importer(@RequestBody ContenuScenario contenu) {
    return service.importer(contenu);
  }

  @Operation(
      summary = "Importer un projet du PMS (brouillon à corriger + rapport d'import)",
      description =
          "Les valeurs par défaut (aléas, décisions, notation) et les hypothèses (unités, rôle"
              + " polyvalent) doivent être confirmées : PUT avec defaultsValidated=true avant"
              + " publication.")
  @ExigePermission(Permission.SCENARIO_IMPORT)
  @PostMapping("/import-pms")
  @ResponseStatus(HttpStatus.CREATED)
  public ImportPmsResponse importerPms(@RequestBody ImportPmsRequest requete) {
    return service.importerPms(requete);
  }

  @Operation(summary = "Lister les scénarios de la classe")
  @ExigePermission(Permission.SCENARIO_READ)
  @GetMapping
  public List<ScenarioResponse> lister() {
    return service.lister();
  }

  @Operation(summary = "Lire un scénario et sa dernière version")
  @ExigePermission(Permission.SCENARIO_READ)
  @GetMapping("/{id}")
  public ScenarioResponse lire(@PathVariable UUID id) {
    return service.lire(id);
  }

  @Operation(
      summary = "Modifier un scénario",
      description =
          "Un nouveau contenu remplace le brouillon, ou crée une nouvelle version si la dernière"
              + " est publiée.")
  @ExigePermission(Permission.SCENARIO_UPDATE)
  @PutMapping("/{id}")
  public ScenarioResponse modifier(
      @PathVariable UUID id, @RequestBody ModifierScenarioRequest requete) {
    return service.modifier(id, requete);
  }

  @Operation(summary = "Publier la dernière version")
  @ExigePermission(Permission.SCENARIO_PUBLISH)
  @PostMapping("/{id}/publish")
  public ScenarioResponse publier(@PathVariable UUID id) {
    return service.publier(id);
  }

  @Operation(
      summary = "Supprimer un scénario sans simulation (409 sinon : l'archiver)",
      description = "Réservé à la permission scenario.archive (pas de permission dédiée en V1).")
  @ExigePermission(Permission.SCENARIO_ARCHIVE)
  @DeleteMapping("/{id}")
  @ResponseStatus(HttpStatus.NO_CONTENT)
  public void supprimer(@PathVariable UUID id) {
    service.supprimer(id);
  }

  @Operation(summary = "Archiver un scénario")
  @ExigePermission(Permission.SCENARIO_ARCHIVE)
  @PostMapping("/{id}/archive")
  public ScenarioResponse archiver(@PathVariable UUID id) {
    return service.archiver(id);
  }
}
