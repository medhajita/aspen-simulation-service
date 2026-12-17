package fr.ece.simulation.ai.controllers;

import fr.ece.simulation.ai.dtos.request.InterpretationRequest;
import fr.ece.simulation.ai.dtos.response.JobAccepteResponse;
import fr.ece.simulation.ai.dtos.response.JobResponse;
import fr.ece.simulation.ai.services.AiJobService;
import fr.ece.simulation.security.services.ExigePermission;
import fr.ece.simulation.security.services.Permission;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "IA")
@RestController
@RequestMapping("/api/v1/ai/interpretations")
public class InterpretationController {

  private final AiJobService service;

  public InterpretationController(AiJobService service) {
    this.service = service;
  }

  @Operation(
      summary = "Interpréter un texte libre (500 caractères max) : 202 + jobId",
      description = "429 si le quota est dépassé ou si une requête est déjà en cours.")
  @ExigePermission(Permission.AI_INTERPRET)
  @PostMapping
  @ResponseStatus(HttpStatus.ACCEPTED)
  public JobAccepteResponse soumettre(@RequestBody InterpretationRequest requete) {
    return service.soumettre(requete);
  }

  @Operation(summary = "Lire un job d'interprétation (à interroger toutes les 2 s)")
  @ExigePermission(Permission.AI_INTERPRET)
  @GetMapping("/{id}")
  public JobResponse lire(@PathVariable UUID id) {
    return service.lire(id);
  }
}
