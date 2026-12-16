package fr.ece.simulation.engine;

import fr.ece.simulation.engine.ContenuScenario.Alea;
import fr.ece.simulation.engine.ContenuScenario.ModeleDecision;
import fr.ece.simulation.engine.ContenuScenario.Notation;
import fr.ece.simulation.engine.ContenuScenario.Personne;
import fr.ece.simulation.engine.ContenuScenario.Tache;
import fr.ece.simulation.engine.Decision.AffecterPersonne;
import fr.ece.simulation.engine.Decision.AjouterRenfort;
import fr.ece.simulation.engine.Decision.DecalerTache;
import fr.ece.simulation.engine.Decision.DemanderProlongation;
import fr.ece.simulation.engine.Decision.HeuresSupplementaires;
import fr.ece.simulation.engine.Decision.ReduirePerimetre;
import fr.ece.simulation.engine.EtatSimulation.EtatPersonne;
import fr.ece.simulation.engine.EtatSimulation.EtatTache;
import fr.ece.simulation.engine.EtatSimulation.Evenement;
import fr.ece.simulation.engine.EtatSimulation.Renfort;
import fr.ece.simulation.engine.EtatSimulation.Score;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Objects;
import java.util.Optional;
import java.util.Set;

/**
 * Copie de travail mutable pour calculer un jour. Interne au moteur : seules des collections
 * ordonnées, pour que le calcul soit identique à chaque rejeu.
 */
final class Calcul {

  static final int DUREE_RENFORT = 3;
  static final int REDUCTION_PERIMETRE_DEMI_JOURS = 2;
  static final int PROLONGATION_JOURS = 2;
  static final int SEUIL_FATIGUE = 3;
  static final int RISQUE_ABSENCE_FATIGUE = 50;
  static final int GARDE_FOU_ECHEANCE = 2;

  private final ContenuScenario scenario;
  final int jour;
  private int echeance;
  private long cout;
  private int qualite;
  private int satisfaction;
  private final Map<String, TacheEnCours> taches = new LinkedHashMap<>();
  private final Map<String, PersonneEnCours> personnes = new LinkedHashMap<>();
  private final List<Renfort> renforts = new ArrayList<>();
  private final List<Evenement> evenements = new ArrayList<>();
  private final Set<String> heuresSupplementaires = new LinkedHashSet<>();

  Calcul(EtatSimulation etat, ContenuScenario scenario) {
    this.scenario = Objects.requireNonNull(scenario, "scenario");
    this.jour = etat.jour() + 1;
    this.echeance = etat.echeance();
    this.cout = etat.cout();
    this.qualite = etat.qualite();
    this.satisfaction = etat.satisfaction();
    for (EtatTache e : etat.taches()) {
      Tache t =
          scenario
              .tache(e.id())
              .orElseThrow(() -> new IllegalArgumentException("tâche inconnue : " + e.id()));
      taches.put(e.id(), new TacheEnCours(t, e));
    }
    for (EtatPersonne e : etat.personnes()) {
      Personne p =
          scenario
              .personne(e.id())
              .orElseThrow(() -> new IllegalArgumentException("personne inconnue : " + e.id()));
      personnes.put(e.id(), new PersonneEnCours(p, e));
    }
    renforts.addAll(etat.renforts());
  }

  // --- Validation -------------------------------------------------------------------------

  Optional<String> verifier(Decision decision) {
    Objects.requireNonNull(decision, "decision");
    Optional<ModeleDecision> modele = scenario.modele(decision.type());
    if (modele.isEmpty()) {
      return Optional.of("décision non disponible dans ce scénario");
    }
    if (jour < modele.get().disponibleAPartirDuJour()) {
      return Optional.of(
          "décision disponible à partir du jour " + modele.get().disponibleAPartirDuJour());
    }
    return switch (decision) {
      case AffecterPersonne a -> verifierAffectation(a);
      case AjouterRenfort r -> verifierTacheOuverte(r.tacheId());
      case DecalerTache d ->
          d.jours() < 1
              ? Optional.of("le décalage doit être d'au moins un jour")
              : verifierTacheOuverte(d.tacheId());
      case ReduirePerimetre r ->
          verifierTacheOuverte(r.tacheId())
              .or(() ->
                  taches.get(r.tacheId()).reste <= REDUCTION_PERIMETRE_DEMI_JOURS
                      ? Optional.of("tâche trop courte pour réduire son périmètre")
                      : Optional.empty());
      case HeuresSupplementaires h -> verifierHeuresSupplementaires(h);
      case DemanderProlongation p -> Optional.empty();
    };
  }

  private Optional<String> verifierTacheOuverte(String tacheId) {
    TacheEnCours t = taches.get(tacheId);
    if (t == null) {
      return Optional.of("tâche inconnue : " + tacheId);
    }
    if (t.terminee()) {
      return Optional.of("tâche déjà terminée : " + tacheId);
    }
    return Optional.empty();
  }

  private Optional<String> verifierAffectation(AffecterPersonne a) {
    PersonneEnCours p = personnes.get(a.personneId());
    if (p == null) {
      return Optional.of("personne inconnue : " + a.personneId());
    }
    Optional<String> tache = verifierTacheOuverte(a.tacheId());
    if (tache.isPresent()) {
      return tache;
    }
    if (!p.role.equals(taches.get(a.tacheId()).role)) {
      return Optional.of("le rôle de " + a.personneId() + " ne correspond pas à la tâche");
    }
    if (a.tacheId().equals(p.tacheId)) {
      return Optional.of(a.personneId() + " est déjà affectée à cette tâche");
    }
    return Optional.empty();
  }

  private Optional<String> verifierHeuresSupplementaires(HeuresSupplementaires h) {
    Optional<String> tache = verifierTacheOuverte(h.tacheId());
    if (tache.isPresent()) {
      return tache;
    }
    if (heuresSupplementaires.contains(h.tacheId())) {
      return Optional.of("heures supplémentaires déjà prévues sur cette tâche");
    }
    boolean quelquUn = personnes.values().stream().anyMatch(p -> h.tacheId().equals(p.tacheId));
    return quelquUn ? Optional.empty() : Optional.of("personne n'est affectée à cette tâche");
  }

  // --- 1. Décisions confirmées ------------------------------------------------------------

  void appliquer(Decision decision) {
    Optional<String> refus = verifier(decision);
    if (refus.isPresent()) {
      throw new DecisionInvalideException(decision, refus.get());
    }
    ModeleDecision modele = scenario.modele(decision.type()).orElseThrow();
    cout += modele.cout();
    qualite -= modele.baisseQualite();
    satisfaction -= modele.baisseSatisfaction();
    switch (decision) {
      case AffecterPersonne a -> personnes.get(a.personneId()).tacheId = a.tacheId();
      case AjouterRenfort r -> renforts.add(new Renfort(r.tacheId(), jour + DUREE_RENFORT - 1));
      case DecalerTache d -> {
        TacheEnCours t = taches.get(d.tacheId());
        t.pasAvant = Math.max(t.pasAvant, jour + d.jours());
      }
      case ReduirePerimetre r -> taches.get(r.tacheId()).reste -= REDUCTION_PERIMETRE_DEMI_JOURS;
      case HeuresSupplementaires h -> heuresSupplementaires.add(h.tacheId());
      case DemanderProlongation p -> echeance += PROLONGATION_JOURS;
    }
  }

  // --- 2. Aléas ---------------------------------------------------------------------------

  void tirerAleas(SplitMix64 hasard) {
    for (PersonneEnCours p : personnes.values()) {
      if (p.fatigue >= SEUIL_FATIGUE && hasard.entier(100) < RISQUE_ABSENCE_FATIGUE) {
        p.absentJusquAu = Math.max(p.absentJusquAu, jour);
        evenements.add(new Evenement("ABSENCE_FATIGUE", p.id, 1));
      }
    }
    for (Alea alea : scenario.aleas()) {
      if (hasard.entier(100) >= alea.probabilite()) {
        continue;
      }
      switch (alea.type()) {
        case ABSENCE -> {
          List<PersonneEnCours> presentes =
              personnes.values().stream().filter(p -> !p.absente(jour)).toList();
          if (!presentes.isEmpty()) {
            PersonneEnCours p = presentes.get(hasard.entier(presentes.size()));
            p.absentJusquAu = jour + alea.valeur() - 1;
            evenements.add(new Evenement(alea.type().name(), p.id, alea.valeur()));
          }
        }
        case RETARD -> {
          List<TacheEnCours> ouvertes =
              taches.values().stream().filter(t -> !t.terminee()).toList();
          if (!ouvertes.isEmpty()) {
            TacheEnCours t = ouvertes.get(hasard.entier(ouvertes.size()));
            t.reste += alea.valeur() * 2;
            evenements.add(new Evenement(alea.type().name(), t.id, alea.valeur()));
          }
        }
        case SURCOUT -> {
          cout += alea.valeur();
          evenements.add(new Evenement(alea.type().name(), null, alea.valeur()));
        }
      }
    }
  }

  // --- 3. Qui peut travailler -------------------------------------------------------------

  List<Equipe> equipes() {
    List<Equipe> equipes = new ArrayList<>();
    for (TacheEnCours t : taches.values()) {
      if (!peutAvancer(t)) {
        continue;
      }
      List<PersonneEnCours> membres =
          personnes.values().stream()
              .filter(p -> t.id.equals(p.tacheId) && !p.absente(jour) && p.role.equals(t.role))
              .toList();
      int nbRenforts =
          (int)
              renforts.stream()
                  .filter(r -> r.tacheId().equals(t.id) && r.dernierJour() >= jour)
                  .count();
      if (!membres.isEmpty() || nbRenforts > 0) {
        equipes.add(new Equipe(t, membres, nbRenforts));
      }
    }
    return equipes;
  }

  /** Dépendances strictes : chaque prédécesseur doit être terminé un jour précédent. */
  private boolean peutAvancer(TacheEnCours t) {
    if (t.terminee() || t.pasAvant > jour) {
      return false;
    }
    for (String dep : t.dependances) {
      TacheEnCours d = taches.get(dep);
      if (d == null || !d.terminee() || d.jourFin >= jour) {
        return false;
      }
    }
    return true;
  }

  // --- 4. Avancement des tâches -----------------------------------------------------------

  /** Première personne : 1 jour (2 demi-journées). Chaque personne en plus : 0,5 jour. */
  void avancer(List<Equipe> equipes) {
    Set<PersonneEnCours> enHeuresSup = new LinkedHashSet<>();
    for (Equipe e : equipes) {
      int nb = e.membres().size() + e.renforts();
      int gain = 2 + (nb - 1);
      if (heuresSupplementaires.contains(e.tache().id)) {
        gain += e.membres().size();
        enHeuresSup.addAll(e.membres());
      }
      TacheEnCours t = e.tache();
      t.reste = Math.max(0, t.reste - gain);
      if (t.terminee()) {
        t.jourFin = jour;
      }
    }
    for (PersonneEnCours p : personnes.values()) {
      p.fatigue = enHeuresSup.contains(p) ? p.fatigue + 1 : Math.max(0, p.fatigue - 1);
    }
  }

  // --- 5. Coûts ---------------------------------------------------------------------------

  /** Toute personne affectée est payée, même absente. */
  void payer() {
    for (PersonneEnCours p : personnes.values()) {
      if (p.tacheId != null) {
        cout += p.coutParJour;
      }
    }
  }

  // --- 6. Indicateurs ---------------------------------------------------------------------

  void mettreAJourIndicateurs() {
    qualite = Math.clamp(qualite, 0, 100);
    satisfaction = Math.clamp(satisfaction, 0, 100);
  }

  // --- 7 et 8. Fin et état du jour --------------------------------------------------------

  EtatSimulation etatDuJour() {
    boolean complet = taches.values().stream().allMatch(TacheEnCours::terminee);
    boolean termine = complet || jour >= GARDE_FOU_ECHEANCE * echeance;
    return new EtatSimulation(
        jour,
        echeance,
        cout,
        qualite,
        satisfaction,
        taches.values().stream().map(TacheEnCours::fige).toList(),
        personnes.values().stream().map(PersonneEnCours::fige).toList(),
        renforts.stream().filter(r -> r.dernierJour() > jour).toList(),
        evenements,
        termine,
        termine ? score(complet) : null);
  }

  /** Pénalités en pourcentage de la durée prévue du projet (CLAUDE.md §5). */
  private Score score(boolean complet) {
    Notation n = scenario.notation();
    int duree = scenario.calendrier().duree();
    int retard = Math.max(0, jour - echeance);
    int delai = complet ? n.delai() * Math.max(0, duree - retard) / duree : 0;
    long budget = scenario.metadonnees().budget();
    long depassement = Math.max(0, cout - budget);
    int pointsBudget = (int) (n.budget() * Math.max(0, budget - depassement) / budget);
    int pointsQualite = n.qualite() * qualite / 100;
    int pointsSatisfaction = n.satisfaction() * satisfaction / 100;
    return new Score(
        delai,
        pointsBudget,
        pointsQualite,
        pointsSatisfaction,
        delai + pointsBudget + pointsQualite + pointsSatisfaction);
  }

  // --- Types internes ---------------------------------------------------------------------

  record Equipe(TacheEnCours tache, List<PersonneEnCours> membres, int renforts) {}

  static final class TacheEnCours {
    final String id;
    final String role;
    final List<String> dependances;
    int reste;
    int pasAvant;
    int jourFin;

    TacheEnCours(Tache tache, EtatTache etat) {
      this.id = tache.id();
      this.role = tache.roleRequis();
      this.dependances = tache.dependances();
      this.reste = etat.resteDemiJours();
      this.pasAvant = etat.pasAvantJour();
      this.jourFin = etat.jourFin();
    }

    boolean terminee() {
      return reste == 0;
    }

    EtatTache fige() {
      return new EtatTache(id, reste, pasAvant, jourFin);
    }
  }

  static final class PersonneEnCours {
    final String id;
    final String role;
    final long coutParJour;
    String tacheId;
    int fatigue;
    int absentJusquAu;

    PersonneEnCours(Personne personne, EtatPersonne etat) {
      this.id = personne.id();
      this.role = personne.role();
      this.coutParJour = personne.coutParJour();
      this.tacheId = etat.tacheId();
      this.fatigue = etat.fatigue();
      this.absentJusquAu = etat.absentJusquAuJour();
    }

    boolean absente(int jour) {
      return jour <= absentJusquAu;
    }

    EtatPersonne fige() {
      return new EtatPersonne(id, tacheId, fatigue, absentJusquAu);
    }
  }
}
