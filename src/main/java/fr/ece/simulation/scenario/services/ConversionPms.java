package fr.ece.simulation.scenario.services;

import fr.ece.simulation.engine.ContenuScenario;
import fr.ece.simulation.engine.ContenuScenario.Affectation;
import fr.ece.simulation.engine.ContenuScenario.Alea;
import fr.ece.simulation.engine.ContenuScenario.Calendrier;
import fr.ece.simulation.engine.ContenuScenario.Metadonnees;
import fr.ece.simulation.engine.ContenuScenario.ModeleDecision;
import fr.ece.simulation.engine.ContenuScenario.Notation;
import fr.ece.simulation.engine.ContenuScenario.Personne;
import fr.ece.simulation.engine.ContenuScenario.Tache;
import fr.ece.simulation.engine.ContenuScenario.TypeAlea;
import fr.ece.simulation.engine.Decision;
import fr.ece.simulation.scenario.dtos.response.RapportImport;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Set;
import org.springframework.stereotype.Component;

/**
 * Convertit un projet PMS en contenu de scénario selon CLAUDE.md §11. L'import est un instantané
 * figé : le scénario ne suit plus le projet ensuite.
 */
@Component
public class ConversionPms {

  /** Le PMS n'a ni rôle ni compétence : l'enseignant corrige après import. */
  static final String ROLE_PAR_DEFAUT = "POLYVALENT";

  public record Resultat(ContenuScenario contenu, RapportImport rapport) {}

  public Resultat convertir(ProjetPms projet) {
    List<String> rejets = new ArrayList<>();
    List<String> hypotheses = new ArrayList<>();

    // Uniquement les work_item feuilles.
    Set<String> parents = new HashSet<>();
    projet
        .workItems()
        .forEach(w -> {
          if (w.parentId() != null) {
            parents.add(w.parentId());
          }
        });
    Map<String, ProjetPms.WorkItem> feuilles = new LinkedHashMap<>();
    for (ProjetPms.WorkItem w : projet.workItems()) {
      if (parents.contains(w.id())) {
        rejets.add("élément parent ignoré : " + w.id() + " (" + w.nom() + ")");
      } else {
        feuilles.put(w.id(), w);
      }
    }

    // Uniquement les dépendances fin-début sans décalage, entre feuilles.
    Map<String, List<String>> dependances = new HashMap<>();
    for (ProjetPms.Dependance d : projet.dependances()) {
      String lien = d.predecesseurId() + " -> " + d.successeurId();
      if (!"FS".equals(d.type())) {
        rejets.add("dépendance " + d.type() + " rejetée (fin-début uniquement) : " + lien);
      } else if (d.decalage() != 0) {
        rejets.add("dépendance avec décalage rejetée : " + lien);
      } else if (!feuilles.containsKey(d.predecesseurId())
          || !feuilles.containsKey(d.successeurId())) {
        rejets.add("dépendance hors éléments feuilles rejetée : " + lien);
      } else {
        dependances
            .computeIfAbsent(d.successeurId(), k -> new ArrayList<>())
            .add(d.predecesseurId());
      }
    }

    List<Tache> taches = new ArrayList<>();
    for (ProjetPms.WorkItem w : feuilles.values()) {
      int effort = (int) Math.max(1, Math.round(w.duree()));
      if (effort != w.duree()) {
        hypotheses.add("durée de " + w.id() + " arrondie à " + effort + " jour(s)");
      }
      taches.add(
          new Tache(
              w.id(),
              w.nom(),
              effort,
              ROLE_PAR_DEFAUT,
              dependances.getOrDefault(w.id(), List.of())));
    }

    // Uniquement les ressources de type HUMAN.
    List<Personne> personnes = new ArrayList<>();
    for (ProjetPms.Ressource r : projet.ressources()) {
      if ("HUMAN".equals(r.type())) {
        personnes.add(new Personne(r.id(), r.nom(), ROLE_PAR_DEFAUT, Math.round(r.cout())));
      } else {
        rejets.add("ressource " + r.type() + " ignorée : " + r.id() + " (" + r.nom() + ")");
      }
    }
    Set<String> humains = new HashSet<>();
    personnes.forEach(p -> humains.add(p.id()));

    List<Affectation> affectations = new ArrayList<>();
    Set<String> dejaAffectees = new HashSet<>();
    for (ProjetPms.Affectation a : projet.affectations()) {
      if (!humains.contains(a.ressourceId()) || !feuilles.containsKey(a.workItemId())) {
        continue;
      }
      if (dejaAffectees.add(a.ressourceId())) {
        affectations.add(new Affectation(a.ressourceId(), a.workItemId()));
      } else {
        rejets.add(
            "affectation supplémentaire ignorée (une tâche par personne) : "
                + a.ressourceId()
                + " -> "
                + a.workItemId());
      }
    }

    int duree = cheminCritique(taches);
    long budget =
        projet.budget() != null
            ? projet.budget()
            : personnes.stream().mapToLong(Personne::coutParJour).sum() * duree;
    hypotheses.add("durées supposées en jours ouvrés : à confirmer");
    hypotheses.add("coûts supposés par jour : à confirmer");
    hypotheses.add(
        "rôle « " + ROLE_PAR_DEFAUT + " » pour toutes les tâches et personnes : à corriger");
    hypotheses.add("durée prévue = chemin critique : " + duree + " jour(s)");
    if (projet.budget() == null) {
      hypotheses.add("budget absent du PMS, estimé à " + budget + " €");
    }

    List<String> defauts =
        List.of(
            "aléas par défaut : absence 10 % (2 j), retard 10 % (1 j), surcoût 5 % (500 €)",
            "modèles de décision par défaut : les 6 commandes, coûts de l'exemple",
            "notation par défaut : délai 40, budget 25, qualité 20, satisfaction 15");

    ContenuScenario contenu =
        new ContenuScenario(
            new Metadonnees(projet.nom(), "Importé du PMS : " + projet.nom(), budget),
            new Calendrier(duree),
            taches,
            personnes,
            affectations,
            List.of(
                new Alea("absence", TypeAlea.ABSENCE, 10, 2),
                new Alea("retard", TypeAlea.RETARD, 10, 1),
                new Alea("surcout", TypeAlea.SURCOUT, 5, 500)),
            List.of(
                new ModeleDecision(Decision.Type.AFFECTER_PERSONNE, 0, 0, 0, 1),
                new ModeleDecision(Decision.Type.AJOUTER_RENFORT, 900, 0, 0, 1),
                new ModeleDecision(Decision.Type.DECALER_TACHE, 0, 0, 0, 1),
                new ModeleDecision(Decision.Type.REDUIRE_PERIMETRE, 0, 10, 0, 1),
                new ModeleDecision(Decision.Type.HEURES_SUPPLEMENTAIRES, 150, 0, 0, 1),
                new ModeleDecision(Decision.Type.DEMANDER_PROLONGATION, 0, 0, 10, 1)),
            new Notation(40, 25, 20, 15));
    return new Resultat(contenu, new RapportImport(rejets, hypotheses, defauts));
  }

  /** Plus long chemin (en jours) dans le graphe des dépendances ; au moins 1. */
  private static int cheminCritique(List<Tache> taches) {
    Map<String, Tache> parId = new HashMap<>();
    taches.forEach(t -> parId.put(t.id(), t));
    Map<String, Integer> fin = new HashMap<>();
    int max = 1;
    for (Tache t : taches) {
      max = Math.max(max, finAuPlusTot(t, parId, fin, new HashSet<>()));
    }
    return max;
  }

  private static int finAuPlusTot(
      Tache t, Map<String, Tache> parId, Map<String, Integer> fin, Set<String> chemin) {
    Integer connu = fin.get(t.id());
    if (connu != null) {
      return connu;
    }
    if (!chemin.add(t.id())) {
      return 0; // cycle : signalé par la validation du scénario
    }
    int debut = 0;
    for (String dep : t.dependances()) {
      Tache p = parId.get(dep);
      if (p != null) {
        debut = Math.max(debut, finAuPlusTot(p, parId, fin, chemin));
      }
    }
    chemin.remove(t.id());
    fin.put(t.id(), debut + t.effort());
    return debut + t.effort();
  }
}
