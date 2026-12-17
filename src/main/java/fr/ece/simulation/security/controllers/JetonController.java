package fr.ece.simulation.security.controllers;

import fr.ece.simulation.security.providers.JetonsDeDeveloppement;
import fr.ece.simulation.security.services.Public;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import java.util.Map;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

/** Fabrique de faux JWT, uniquement en mode {@code dev} (frontend et tests). */
@Tag(name = "Développement")
@RestController
@RequestMapping("/api/v1/dev/jetons")
@ConditionalOnProperty(name = "aspen.autorisation.mode", havingValue = "dev", matchIfMissing = true)
public class JetonController {

  private final JetonsDeDeveloppement jetons;

  public JetonController(JetonsDeDeveloppement jetons) {
    this.jetons = jetons;
  }

  @Operation(summary = "Créer un faux JWT pour un utilisateur de test (mode dev seulement)")
  @Public
  @GetMapping
  public Map<String, String> creer(
      @RequestParam String utilisateur, @RequestParam String organisation) {
    return Map.of("jeton", jetons.creer(utilisateur, organisation));
  }
}
