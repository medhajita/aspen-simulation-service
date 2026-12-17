package fr.ece.simulation.ai.providers;

import fr.ece.simulation.ai.services.ContexteIA;
import fr.ece.simulation.ai.services.InterpreteurIA;
import fr.ece.simulation.shared.exceptions.ServiceIndisponibleException;
import java.time.Duration;
import java.util.concurrent.CompletableFuture;
import java.util.concurrent.TimeUnit;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.ai.chat.prompt.Prompt;
import org.springframework.ai.ollama.api.OllamaChatOptions;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

/**
 * Ollama local via Spring AI (CLAUDE.md §9) : modèle principal (Qwen3 8B, 60 s), puis secours
 * (Qwen3 4B, 30 s). Sortie forcée en JSON, température 0, sans réflexion. Activé par {@code
 * aspen.ia.mode=ollama}.
 */
@Component
@ConditionalOnProperty(name = "aspen.ia.mode", havingValue = "ollama")
class OllamaInterpreteur implements InterpreteurIA {

  private static final Logger LOG = LoggerFactory.getLogger(OllamaInterpreteur.class);

  private final ChatModel chatModel;
  private final String modelePrincipal;
  private final String modeleSecours;
  private final Duration delaiPrincipal;
  private final Duration delaiSecours;

  OllamaInterpreteur(
      ChatModel chatModel,
      @Value("${aspen.ia.modele-principal}") String modelePrincipal,
      @Value("${aspen.ia.modele-secours}") String modeleSecours,
      @Value("${aspen.ia.delai-principal}") Duration delaiPrincipal,
      @Value("${aspen.ia.delai-secours}") Duration delaiSecours) {
    this.chatModel = chatModel;
    this.modelePrincipal = modelePrincipal;
    this.modeleSecours = modeleSecours;
    this.delaiPrincipal = delaiPrincipal;
    this.delaiSecours = delaiSecours;
  }

  @Override
  public String interpreter(String texte, ContexteIA contexte) {
    String prompt = prompt(texte, contexte);
    try {
      return appeler(modelePrincipal, delaiPrincipal, prompt);
    } catch (Exception principal) {
      LOG.warn("modèle principal indisponible ({}), essai du secours", principal.getClass());
      try {
        return appeler(modeleSecours, delaiSecours, prompt);
      } catch (Exception secours) {
        throw new ServiceIndisponibleException("IA indisponible");
      }
    }
  }

  private String appeler(String modele, Duration delai, String prompt) throws Exception {
    OllamaChatOptions options = options(modele);
    return CompletableFuture.supplyAsync(
            () -> chatModel.call(new Prompt(prompt, options)).getResult().getOutput().getText())
        .get(delai.toMillis(), TimeUnit.MILLISECONDS);
  }

  /** Sortie JSON, température 0, sans mode réflexion de Qwen3 (19 s contre 3 s, même résultat). */
  static OllamaChatOptions options(String modele) {
    return OllamaChatOptions.builder()
        .model(modele)
        .temperature(0.0)
        .format("json")
        .disableThinking()
        .build();
  }

  static String prompt(String texte, ContexteIA contexte) {
    return """
    Tu traduis la demande d'un étudiant en UNE commande JSON pour une simulation de gestion \
    de projet. Réponds uniquement par un objet JSON, sans texte autour.

    Commandes possibles (champ "type") parmi : %s
    - AFFECTER_PERSONNE : {"type":"AFFECTER_PERSONNE","personneId":"...","tacheId":"..."}
    - AJOUTER_RENFORT : {"type":"AJOUTER_RENFORT","tacheId":"..."}
    - DECALER_TACHE : {"type":"DECALER_TACHE","tacheId":"...","jours":1}
    - REDUIRE_PERIMETRE : {"type":"REDUIRE_PERIMETRE","tacheId":"..."}
    - HEURES_SUPPLEMENTAIRES : {"type":"HEURES_SUPPLEMENTAIRES","tacheId":"..."}
    - DEMANDER_PROLONGATION : {"type":"DEMANDER_PROLONGATION"}
    Identifiants de tâches : %s. Identifiants de personnes : %s.
    Une décision s'applique toujours le lendemain. Si la demande ne correspond à aucune \
    commande, ou vise le jour même, réponds {"type":"INCOMPRIS"}.

    État du projet :
    %s

    Demande de l'étudiant :
    %s
    """
        .formatted(
            contexte.types(),
            contexte.taches(),
            contexte.personnes(),
            contexte.description(),
            texte);
  }
}
