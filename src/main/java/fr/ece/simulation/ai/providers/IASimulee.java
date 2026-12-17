package fr.ece.simulation.ai.providers;

import fr.ece.simulation.ai.services.ContexteIA;
import fr.ece.simulation.ai.services.InterpreteurIA;
import java.text.Normalizer;
import java.util.Arrays;
import java.util.List;
import java.util.Locale;
import java.util.Optional;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.stereotype.Component;

/**
 * IA simulée (CLAUDE.md §9) : réponses prédéfinies par mots-clés, pour les développeurs sans GPU et
 * pour la CI. Déterministe. Activée par défaut ({@code aspen.ia.mode=simulee}).
 *
 * <p>Exemples : « heures sup sur A », « renfort sur B », « réduire le périmètre de B », « décaler D
 * de 2 jours », « affecter chloe à B », « demander une prolongation ».
 */
@Component
@ConditionalOnProperty(name = "aspen.ia.mode", havingValue = "simulee", matchIfMissing = true)
class IASimulee implements InterpreteurIA {

  @Override
  public String interpreter(String texte, ContexteIA contexte) {
    String t = normaliser(texte);
    List<String> mots = Arrays.asList(texte.split("[^\\p{L}\\p{N}_-]+"));
    Optional<String> tache = contexte.taches().stream().filter(mots::contains).findFirst();
    Optional<String> personne =
        contexte.personnes().stream()
            .filter(p -> mots.stream().anyMatch(m -> m.equalsIgnoreCase(p)))
            .findFirst();

    if (t.contains("prolong")) {
      return "{\"type\":\"DEMANDER_PROLONGATION\"}";
    }
    if (tache.isEmpty()) {
      return incompris();
    }
    if (t.contains("heure") && t.contains("sup")) {
      return commande("HEURES_SUPPLEMENTAIRES", tache.get());
    }
    if (t.contains("renfort")) {
      return commande("AJOUTER_RENFORT", tache.get());
    }
    if (t.contains("reduire") || t.contains("perimetre")) {
      return commande("REDUIRE_PERIMETRE", tache.get());
    }
    if (t.contains("decal")) {
      int jours =
          mots.stream()
              .filter(m -> m.matches("\\d{1,2}"))
              .mapToInt(Integer::parseInt)
              .findFirst()
              .orElse(1);
      return "{\"type\":\"DECALER_TACHE\",\"tacheId\":\""
          + tache.get()
          + "\",\"jours\":"
          + jours
          + "}";
    }
    if (t.contains("affect") && personne.isPresent()) {
      return "{\"type\":\"AFFECTER_PERSONNE\",\"personneId\":\""
          + personne.get()
          + "\",\"tacheId\":\""
          + tache.get()
          + "\"}";
    }
    return incompris();
  }

  private static String commande(String type, String tache) {
    return "{\"type\":\"" + type + "\",\"tacheId\":\"" + tache + "\"}";
  }

  private static String incompris() {
    return "{\"type\":\"" + TYPE_INCOMPRIS + "\"}";
  }

  private static String normaliser(String texte) {
    return Normalizer.normalize(texte, Normalizer.Form.NFD)
        .replaceAll("\\p{M}", "")
        .toLowerCase(Locale.ROOT);
  }
}
