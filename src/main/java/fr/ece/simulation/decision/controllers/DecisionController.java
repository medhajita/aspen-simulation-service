package fr.ece.simulation.decision.controllers;

import fr.ece.simulation.decision.dtos.request.ProposerRequest;
import fr.ece.simulation.decision.dtos.response.DecisionResponse;
import fr.ece.simulation.decision.dtos.response.ProposalResponse;
import fr.ece.simulation.decision.dtos.response.SuggestionResponse;
import fr.ece.simulation.decision.services.DecisionService;
import fr.ece.simulation.security.services.ExigePermission;
import fr.ece.simulation.security.services.Permission;
import fr.ece.simulation.security.services.UtilisateurCourant;
import fr.ece.simulation.shared.web.Idempotence;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.media.Content;
import io.swagger.v3.oas.annotations.media.Schema;
import io.swagger.v3.oas.annotations.responses.ApiResponse;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import java.util.UUID;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestHeader;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@Tag(name = "Décisions")
@RestController
@RequestMapping("/api/v1")
public class DecisionController {

  private final DecisionService service;
  private final Idempotence idempotence;
  private final UtilisateurCourant utilisateur;

  public DecisionController(
      DecisionService service, Idempotence idempotence, UtilisateurCourant utilisateur) {
    this.service = service;
    this.idempotence = idempotence;
    this.utilisateur = utilisateur;
  }

  @Operation(summary = "Décisions possibles pour le jour suivant (générées par le moteur)")
  @ExigePermission(Permission.DECISION_CREATE)
  @GetMapping("/simulations/{id}/suggestions")
  public List<SuggestionResponse> suggestions(@PathVariable UUID id) {
    return service.suggestions(id);
  }

  @Operation(
      summary = "Proposer une commande complète (revalidée, expire après 10 minutes)",
      description = "En-tête Idempotency-Key facultatif.")
  @ApiResponse(
      responseCode = "201",
      content = @Content(schema = @Schema(implementation = ProposalResponse.class)))
  @ExigePermission(Permission.DECISION_CREATE)
  @PostMapping("/simulations/{id}/proposals")
  public ResponseEntity<?> proposer(
      @PathVariable UUID id,
      @RequestBody ProposerRequest requete,
      @RequestHeader(value = Idempotence.EN_TETE, required = false) String cle,
      HttpServletRequest http) {
    return idempotence.executer(
        utilisateur.id(),
        http,
        cle,
        requete,
        () -> ResponseEntity.status(HttpStatus.CREATED).body(service.proposer(id, requete)));
  }

  @Operation(
      summary = "Confirmer une proposition : décision en attente pour le lendemain",
      description = "410 si expirée, 409 si l'état a changé, 422 si la commande n'est plus valide.")
  @ApiResponse(
      responseCode = "201",
      content = @Content(schema = @Schema(implementation = DecisionResponse.class)))
  @ExigePermission(Permission.DECISION_CONFIRM)
  @PostMapping("/proposals/{id}/confirm")
  public ResponseEntity<?> confirmer(
      @PathVariable UUID id,
      @RequestHeader(value = Idempotence.EN_TETE, required = false) String cle,
      HttpServletRequest http) {
    return idempotence.executer(
        utilisateur.id(),
        http,
        cle,
        null,
        () -> ResponseEntity.status(HttpStatus.CREATED).body(service.confirmer(id)));
  }

  @Operation(summary = "Lister les décisions d'une simulation")
  @ExigePermission(Permission.SIMULATION_READ)
  @GetMapping("/simulations/{id}/decisions")
  public List<DecisionResponse> decisions(@PathVariable UUID id) {
    return service.lister(id);
  }

  @Operation(summary = "Annuler une décision en attente (tant que le jour n'a pas avancé)")
  @ApiResponse(responseCode = "204")
  @ExigePermission(Permission.DECISION_CANCEL)
  @DeleteMapping("/decisions/{id}")
  public ResponseEntity<?> annuler(
      @PathVariable UUID id,
      @RequestHeader(value = Idempotence.EN_TETE, required = false) String cle,
      HttpServletRequest http) {
    return idempotence.executer(
        utilisateur.id(),
        http,
        cle,
        null,
        () -> {
          service.annuler(id);
          return ResponseEntity.noContent().build();
        });
  }
}
