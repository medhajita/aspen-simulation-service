package fr.ece.simulation.simulation.controllers;

import fr.ece.simulation.engine.EtatSimulation;
import fr.ece.simulation.shared.exceptions.DonneesInvalidesException;
import fr.ece.simulation.simulation.dtos.request.DemarrerSimulationRequest;
import fr.ece.simulation.simulation.dtos.response.JourResponse;
import fr.ece.simulation.simulation.dtos.response.RejeuResponse;
import fr.ece.simulation.simulation.dtos.response.SimulationResponse;
import fr.ece.simulation.simulation.services.SimulationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Simulations")
@RestController
@RequestMapping("/api/v1/simulations")
public class SimulationController {

  private final SimulationService service;

  public SimulationController(SimulationService service) {
    this.service = service;
  }

  @Operation(summary = "Démarrer une simulation sur la dernière version publiée d'un scénario")
  @PostMapping
  public ResponseEntity<SimulationResponse> demarrer(
      @RequestBody DemarrerSimulationRequest requete) {
    return avecEtag(HttpStatus.CREATED, service.demarrer(requete));
  }

  @Operation(summary = "Lire une simulation et l'état du jour courant")
  @GetMapping("/{id}")
  public ResponseEntity<SimulationResponse> lire(@PathVariable UUID id) {
    return avecEtag(HttpStatus.OK, service.lire(id));
  }

  @Operation(
      summary = "Passer au jour suivant",
      description = "En-tête If-Match facultatif (ETag reçu) : 409 si l'état a changé.")
  @PostMapping("/{id}/advance")
  public ResponseEntity<SimulationResponse> avancer(
      @PathVariable UUID id,
      @RequestHeader(value = HttpHeaders.IF_MATCH, required = false) String ifMatch) {
    return avecEtag(HttpStatus.OK, service.avancer(id, version(ifMatch)));
  }

  @Operation(summary = "Lire l'état enregistré d'un jour")
  @GetMapping("/{id}/days/{day}")
  public JourResponse jour(@PathVariable UUID id, @PathVariable int day) {
    return service.jour(id, day);
  }

  @Operation(summary = "Score final (409 tant que la simulation n'est pas terminée)")
  @GetMapping("/{id}/score")
  public EtatSimulation.Score score(@PathVariable UUID id) {
    return service.score(id);
  }

  @Operation(summary = "Rejouer la simulation sans IA et comparer aux jours enregistrés")
  @PostMapping("/{id}/replay")
  public RejeuResponse rejouer(@PathVariable UUID id) {
    return service.rejouer(id);
  }

  private static ResponseEntity<SimulationResponse> avecEtag(
      HttpStatus statut, SimulationResponse reponse) {
    return ResponseEntity.status(statut).eTag("\"" + reponse.stateVersion() + "\"").body(reponse);
  }

  /** Accepte {@code "3"}, {@code W/"3"} ou {@code 3}. */
  private static Long version(String ifMatch) {
    if (ifMatch == null || ifMatch.isBlank()) {
      return null;
    }
    String valeur = ifMatch.trim().replaceFirst("^W/", "").replace("\"", "");
    try {
      return Long.parseLong(valeur);
    } catch (NumberFormatException e) {
      throw new DonneesInvalidesException(List.of("If-Match invalide : " + ifMatch));
    }
  }
}
