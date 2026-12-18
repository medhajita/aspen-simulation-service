package fr.ece.simulation;

import java.nio.charset.StandardCharsets;
import java.util.Base64;

/** Faux JWT de développement pour les tests (même format que l'endpoint /api/v1/dev/jetons). */
final class JetonsDeTest {

  static final String CLASSE = "classe-dev";

  private JetonsDeTest() {}

  static String bearer(String sub, String organisation) {
    Base64.Encoder b64 = Base64.getUrlEncoder().withoutPadding();
    String entete =
        b64.encodeToString("{\"alg\":\"none\",\"typ\":\"JWT\"}".getBytes(StandardCharsets.UTF_8));
    String charge =
        b64.encodeToString(
            ("{\"sub\":\"" + sub + "\",\"organization_id\":\"" + organisation + "\"}")
                .getBytes(StandardCharsets.UTF_8));
    return "Bearer " + entete + "." + charge + ".";
  }

  /** L'enseignant gère les scénarios, l'étudiant joue (chemin relatif à /api/v1). */
  static String pour(String chemin, String etudiant) {
    return chemin.startsWith("/scenarios")
            || chemin.equals("/simulations/class")
            || chemin.equals("/class/students")
        ? bearer("enseignant-dev", CLASSE)
        : bearer(etudiant, CLASSE);
  }

  static String pour(String chemin) {
    return pour(chemin, "etudiant-dev");
  }
}
