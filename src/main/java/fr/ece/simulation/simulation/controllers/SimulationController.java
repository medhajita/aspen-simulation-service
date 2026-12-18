package fr.ece.simulation.simulation.controllers;

import fr.ece.simulation.engine.EtatSimulation;
import fr.ece.simulation.security.services.ExigePermission;
import fr.ece.simulation.security.services.Permission;
import fr.ece.simulation.security.services.UtilisateurCourant;
import fr.ece.simulation.shared.exceptions.DonneesInvalidesException;
import fr.ece.simulation.shared.web.Idempotence;
import fr.ece.simulation.simulation.dtos.request.DemarrerSimulationRequest;
import fr.ece.simulation.simulation.dtos.response.JourResponse;
import fr.ece.simulation.simulation.dtos.response.RejeuResponse;
import fr.ece.simulation.simulation.dtos.response.SimulationClasseResponse;
import fr.ece.simulation.simulation.dtos.response.SimulationResponse;
import fr.ece.simulation.simulation.dtos.response.SimulationResumeResponse;
import fr.ece.simulation.simulation.services.SimulationService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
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
  private final Idempotence idempotence;
  private final UtilisateurCourant utilisateur;

  public SimulationController(
      SimulationService service, Idempotence idempotence, UtilisateurCourant utilisateur) {
    this.service = service;
    this.idempotence = idempotence;
    this.utilisateur = utilisateur;
  }

  @Operation(summary = "Démarrer une simulation sur la dernière version publiée d'un scénario")
  @ApiResponse(
      responseCode = "201",
      content = @Content(schema = @Schema(implementation = SimulationResponse.class)))
  @ExigePermission(Permission.SIMULATION_START)
  @PostMapping
  public ResponseEntity<?> demarrer(
      @RequestBody DemarrerSimulationRequest requete,
      @RequestHeader(value = Idempotence.EN_TETE, required = false) String cle,
      HttpServletRequest http) {
    return idempotence.executer(
        utilisateur.id(),
        http,
        cle,
        requete,
        () -> avecEtag(HttpStatus.CREATED, service.demarrer(requete)));
  }

  @Operation(summary = "Mes simulations (la plus récente d'abord), pour reprendre ma progression")
  @ExigePermission(Permission.SIMULATION_READ)
  @GetMapping
  public List<SimulationResumeResponse> lister() {
    return service.lister();
  }

  @Operation(summary = "Simulations de la classe avec le score de chaque étudiant (enseignant)")
  @ExigePermission(Permission.CLASS_READ)
  @GetMapping("/class")
  public List<SimulationClasseResponse> listerClasse() {
    return service.listerClasse();
  }

  @Operation(summary = "Lire une simulation et l'état du jour courant")
  @ExigePermission(Permission.SIMULATION_READ)
  @GetMapping("/{id}")
  public ResponseEntity<SimulationResponse> lire(@PathVariable UUID id) {
    return avecEtag(HttpStatus.OK, service.lire(id));
  }

  @Operation(
      summary = "Passer au jour suivant",
      description =
          "En-têtes facultatifs : If-Match (ETag reçu, 409 si l'état a changé) et"
              + " Idempotency-Key.")
  @ApiResponse(
      responseCode = "200",
      content = @Content(schema = @Schema(implementation = SimulationResponse.class)))
  @ExigePermission(Permission.SIMULATION_ADVANCE)
  @PostMapping("/{id}/advance")
  public ResponseEntity<?> avancer(
      @PathVariable UUID id,
      @RequestHeader(value = HttpHeaders.IF_MATCH, required = false) String ifMatch,
      @RequestHeader(value = Idempotence.EN_TETE, required = false) String cle,
      HttpServletRequest http) {
    Long attendue = version(ifMatch);
    return idempotence.executer(
        utilisateur.id(),
        http,
        cle,
        attendue,
        () -> avecEtag(HttpStatus.OK, service.avancer(id, attendue)));
  }

  @Operation(summary = "Lire l'état enregistré d'un jour")
  @ExigePermission(Permission.SIMULATION_READ)
  @GetMapping("/{id}/days/{day}")
  public JourResponse jour(@PathVariable UUID id, @PathVariable int day) {
    return service.jour(id, day);
  }

  @Operation(summary = "Score final (409 tant que la simulation n'est pas terminée)")
  @ExigePermission(Permission.SCORE_READ)
  @GetMapping("/{id}/score")
  public EtatSimulation.Score score(@PathVariable UUID id) {
    return service.score(id);
  }

  @Operation(summary = "Rejouer la simulation sans IA et comparer aux jours enregistrés")
  @ExigePermission(Permission.SIMULATION_REPLAY)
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
