package fr.ece.simulation.scenario.controllers;

import fr.ece.simulation.scenario.services.ProjetPms;
import fr.ece.simulation.scenario.services.ScenarioService;
import fr.ece.simulation.security.services.ExigePermission;
import fr.ece.simulation.security.services.Permission;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "PMS")
@RestController
@RequestMapping("/api/v1/pms")
public class PmsController {

  private final ScenarioService service;

  public PmsController(ScenarioService service) {
    this.service = service;
  }

  @Operation(summary = "Projets disponibles dans le PMS")
  @ExigePermission(Permission.SCENARIO_IMPORT)
  @GetMapping("/projects")
  public List<ProjetPms.Resume> projets() {
    return service.projetsPms();
  }
}
