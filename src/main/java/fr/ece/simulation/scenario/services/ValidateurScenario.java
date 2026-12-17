package fr.ece.simulation.scenario.services;

import fr.ece.simulation.engine.ContenuScenario;
import fr.ece.simulation.engine.ContenuScenario.Affectation;
import fr.ece.simulation.engine.ContenuScenario.ModeleDecision;
import fr.ece.simulation.engine.ContenuScenario.Personne;
import fr.ece.simulation.engine.ContenuScenario.Tache;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import org.springframework.stereotype.Component;

/**
 * Vérifie la cohérence d'un contenu de scénario, au-delà de ce que vérifient les records du moteur.
 */
@Component
public class ValidateurScenario {

  /** Liste des erreurs, vide si le contenu est valide. */
  public List<String> verifier(ContenuScenario contenu) {
    List<String> erreurs = new ArrayList<>();
    if (contenu == null) {
      return List.of("le contenu du scénario est obligatoire");
    }
    if (contenu.taches().isEmpty()) {
      erreurs.add("au moins une tâche est requise");
    }
    if (contenu.personnes().isEmpty()) {
      erreurs.add("au moins une personne est requise");
    }
    doublons(contenu.taches().stream().map(Tache::id).toList(), "tâche", erreurs);
    doublons(contenu.personnes().stream().map(Personne::id).toList(), "personne", erreurs);
    doublons(
        contenu.modelesDecision().stream().map(m -> m.type().name()).toList(),
        "modèle de décision",
        erreurs);
    verifierDependances(contenu, erreurs);
    verifierAffectations(contenu, erreurs);
    for (ModeleDecision m : contenu.modelesDecision()) {
      if (m.disponibleAPartirDuJour() < 1) {
        erreurs.add("le modèle " + m.type() + " doit être disponible à partir du jour 1 ou plus");
      }
    }
    return erreurs;
  }

  private static void doublons(List<String> ids, String quoi, List<String> erreurs) {
    Set<String> vus = new HashSet<>();
    for (String id : ids) {
      if (!vus.add(id)) {
        erreurs.add(quoi + " en double : " + id);
      }
    }
  }

  private static void verifierDependances(ContenuScenario contenu, List<String> erreurs) {
    Map<String, List<String>> graphe = new HashMap<>();
    for (Tache t : contenu.taches()) {
      graphe.put(t.id(), t.dependances());
    }
    for (Tache t : contenu.taches()) {
      for (String dep : t.dependances()) {
        if (!graphe.containsKey(dep)) {
          erreurs.add("la tâche " + t.id() + " dépend d'une tâche inconnue : " + dep);
        }
      }
    }
    Set<String> termines = new HashSet<>();
    for (Tache t : contenu.taches()) {
      if (enCycle(t.id(), graphe, new HashSet<>(), termines)) {
        erreurs.add("dépendances circulaires autour de la tâche " + t.id());
        return;
      }
    }
  }

  private static boolean enCycle(
      String id, Map<String, List<String>> graphe, Set<String> chemin, Set<String> termines) {
    if (termines.contains(id) || !graphe.containsKey(id)) {
      return false;
    }
    if (!chemin.add(id)) {
      return true;
    }
    for (String dep : graphe.get(id)) {
      if (enCycle(dep, graphe, chemin, termines)) {
        return true;
      }
    }
    chemin.remove(id);
    termines.add(id);
    return false;
  }

  private static void verifierAffectations(ContenuScenario contenu, List<String> erreurs) {
    Set<String> affectees = new HashSet<>();
    for (Affectation a : contenu.affectationsInitiales()) {
      Optional<Personne> p = contenu.personne(a.personneId());
      Optional<Tache> t = contenu.tache(a.tacheId());
      if (p.isEmpty() || t.isEmpty()) {
        erreurs.add("affectation initiale inconnue : " + a.personneId() + " -> " + a.tacheId());
      } else if (!p.get().role().equals(t.get().roleRequis())) {
        erreurs.add("rôle incompatible : " + a.personneId() + " -> " + a.tacheId());
      }
      if (!affectees.add(a.personneId())) {
        erreurs.add("personne affectée deux fois : " + a.personneId());
      }
    }
  }
}
