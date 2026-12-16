# Moteur de simulation — règles complémentaires (version 1.0.0)

CLAUDE.md §4 et §5 restent la référence. Ce document fixe ce qu'ils ne précisent pas.
Toute modification d'une règle ci-dessous change le résultat des simulations : il faut alors
changer `Moteur.VERSION` et le résultat figé de `RejeuTest`.

## API

| Méthode | Rôle |
|---|---|
| `etatInitial(scenario)` | État du jour 0, avec les affectations initiales (rôle vérifié). |
| `avancerUnJour(etat, scenario, decisions, graine)` | Signature de CLAUDE.md §4. |
| `decisionsPossibles(etat, scenario)` | **Écart avec §4** : le scénario est nécessaire, car il porte les modèles de décision. |
| `valider(etat, scenario, decision)` | Raison du refus, ou vide. Sert au backend avant de créer une `proposal`. |

`Decision` est, dans le moteur, l'interface scellée des 6 commandes. Ce n'est pas l'entité
`decision.entities.Decision`.

## Unités

- Un jour de simulation est un jour ouvré. Il n'y a ni week-end ni jour férié en V1.
- L'effort est en jours dans le scénario et en demi-journées dans l'état.
- Les montants sont en euros entiers.
- Qualité et satisfaction vont de 0 à 100 et commencent à 100.
- Les probabilités sont en pour cent par jour.
- Aucun nombre à virgule : le rejeu est exact sur toute JVM.

## Hasard

- Le générateur est SplitMix64. Le flux d'un jour vaut `SplitMix64(SplitMix64(graine ^ jour × γ).suivant())`.
  Chaque jour a donc ses propres tirages, et reprendre la simulation depuis un jour enregistré
  donne la même suite.
- Les tirages se font toujours dans le même ordre :
  1. le risque de fatigue, personne par personne, dans l'ordre du scénario ;
  2. les aléas, dans l'ordre du scénario.

## Décisions

- Elles sont appliquées dans l'ordre de la liste reçue (ordre de confirmation).
- Chacune est revalidée au moment où elle s'applique. Une décision invalide lève
  `DecisionInvalideException`.
- Une décision n'est disponible que si le scénario en a un modèle (`ModeleDecision`), et seulement
  à partir du jour `disponibleAPartirDuJour`.
- Le coût et les baisses de qualité ou de satisfaction viennent du modèle, jamais de la commande.

| Commande | Effet | Conditions |
|---|---|---|
| `AffecterPersonne` | Change l'affectation de la personne. | Tâche non terminée, rôle identique, pas déjà affectée à cette tâche. |
| `AjouterRenfort` | Ajoute 1 personne sur la tâche pendant 3 jours, à partir du jour d'application. Elle compte comme une personne en plus dans l'équipe. Le coût du modèle est payé une fois. | Tâche non terminée. |
| `DecalerTache(jours)` | La tâche ne peut pas avancer avant `jour d'application + jours`. | Tâche non terminée, `jours ≥ 1`. |
| `ReduirePerimetre` | −1 jour d'effort restant. | Il doit rester plus d'1 jour d'effort. |
| `HeuresSupplementaires` | Pour la journée seulement : +0,5 jour par personne affectée et présente, et +1 de fatigue pour chacune. | Tâche non terminée, au moins une personne affectée, une seule fois par tâche et par jour. |
| `DemanderProlongation` | +2 jours d'échéance. | Aucune. |

## Aléas (V1)

| Type | Effet de `valeur` |
|---|---|
| `ABSENCE` | Une personne présente, tirée au sort, est absente `valeur` jours, à partir du jour même. |
| `RETARD` | Une tâche non terminée, tirée au sort, prend `valeur` jours d'effort en plus. |
| `SURCOUT` | `valeur` euros ajoutés au coût. |

Chaque aléa est tiré une fois par jour, avec sa probabilité. Les aléas révélés sont dans
`EtatSimulation.evenements`, qui correspond à la colonne `simulation_days.events`.

## Travail, fatigue et coûts

- Une personne peut travailler si elle est affectée, présente, et du bon rôle.
- Une tâche peut avancer si :
  - elle n'est pas terminée ;
  - elle n'est pas décalée ;
  - chacune de ses dépendances a été terminée un jour précédent.
- Avancement d'une tâche : 1 jour pour la première personne, puis 0,5 jour par personne en plus
  (renforts compris).
- Fatigue : +1 par jour d'heures supplémentaires et −1 (minimum 0) chaque autre jour. Si la fatigue
  est au moins à 3, il y a 50 % de risque d'absence ce jour-là (événement `ABSENCE_FATIGUE`).
- Chaque jour, toute personne affectée est payée de son coût par jour, même si elle est absente,
  même si sa tâche est terminée. L'affectation reste valable jusqu'à ce qu'elle soit changée.
  Une personne sans affectation n'est pas payée.

## Fin et score

- La simulation se termine quand toutes les tâches sont terminées. Un garde-fou l'arrête aussi au
  jour `2 × échéance`.
- Le score n'est calculé qu'à la fin. Toutes les divisions sont entières, arrondies vers le bas.

| Critère | Calcul |
|---|---|
| Délai (40) | `40 × max(0, durée − retard) / durée`, avec `retard = max(0, jour de fin − échéance)`. Vaut 0 si le garde-fou a arrêté la simulation. |
| Budget (25) | `25 × max(0, budget − dépassement) / budget`. |
| Qualité (20) | `20 × qualité / 100`. |
| Satisfaction (15) | `15 × satisfaction / 100`. |

`durée` est la durée initiale du scénario. Une prolongation repousse l'échéance, donc réduit le
retard, mais baisse la satisfaction.

## Encore ouvert

- Les week-ends et le calendrier réel. Ils pourraient arriver avec le format JSON du scénario, à
  l'étape 4.
- Les valeurs par défaut des aléas et des modèles pour l'import PMS (CLAUDE.md §15).
