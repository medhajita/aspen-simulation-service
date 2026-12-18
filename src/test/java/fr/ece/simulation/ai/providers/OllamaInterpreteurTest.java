package fr.ece.simulation.ai.providers;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.argThat;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import fr.ece.simulation.ai.services.ContexteIA;
import fr.ece.simulation.shared.exceptions.ServiceIndisponibleException;
import java.time.Duration;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.ai.chat.messages.AssistantMessage;
import org.springframework.ai.chat.model.ChatModel;
import org.springframework.ai.chat.model.ChatResponse;
import org.springframework.ai.chat.model.Generation;
import org.springframework.ai.chat.prompt.Prompt;

/** Repli du modèle principal vers le modèle de secours, sans Ollama réel. */
class OllamaInterpreteurTest {

  private static final ContexteIA CONTEXTE =
      new ContexteIA("Jour 0", List.of("A"), List.of("alice"), List.of("DEMANDER_PROLONGATION"));

  private final ChatModel chatModel = mock(ChatModel.class);

  private final OllamaInterpreteur interpreteur =
      new OllamaInterpreteur(
          chatModel, "principal", "secours", Duration.ofSeconds(2), Duration.ofSeconds(2));

  private static boolean modele(Prompt prompt, String nom) {
    return prompt != null && nom.equals(prompt.getOptions().getModel());
  }

  private static ChatResponse reponse(String texte) {
    return new ChatResponse(List.of(new Generation(new AssistantMessage(texte))));
  }

  @Test
  void utilise_le_modele_principal() {
    when(chatModel.call(argThat((Prompt p) -> modele(p, "principal"))))
        .thenReturn(reponse("{\"type\":\"DEMANDER_PROLONGATION\"}"));
    assertThat(interpreteur.interpreter("prolongation", CONTEXTE)).contains("PROLONGATION");
  }

  @Test
  void bascule_sur_le_secours_puis_503() {
    when(chatModel.call(argThat((Prompt p) -> modele(p, "principal"))))
        .thenThrow(new IllegalStateException("panne"));
    when(chatModel.call(argThat((Prompt p) -> modele(p, "secours"))))
        .thenReturn(reponse("{\"type\":\"INCOMPRIS\"}"));
    assertThat(interpreteur.interpreter("?", CONTEXTE)).contains("INCOMPRIS");

    when(chatModel.call(argThat((Prompt p) -> modele(p, "secours"))))
        .thenThrow(new IllegalStateException("panne"));
    assertThatThrownBy(() -> interpreteur.interpreter("?", CONTEXTE))
        .isInstanceOf(ServiceIndisponibleException.class);
  }

  @Test
  void les_options_desactivent_la_reflexion() {
    var options = OllamaInterpreteur.options("principal");
    assertThat(options.getThinkOption().toJsonValue()).isEqualTo(false);
    assertThat(options.getModel()).isEqualTo("principal");
    assertThat(options.getTemperature()).isZero();
  }

  @Test
  void le_prompt_ne_contient_que_le_contexte_autorise() {
    String prompt = OllamaInterpreteur.prompt("renfort sur A", CONTEXTE);
    assertThat(prompt).contains("renfort sur A", "[A]", "[alice]", "INCOMPRIS");
  }
}
