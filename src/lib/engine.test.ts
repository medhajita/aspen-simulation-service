import { describe, expect, it } from 'vitest'
import type { Activity, Assignment, Resource, Scenario } from '../types/project'
import type { Decision, Risk } from '../types/simulation'
import {
  applyDecision,
  buildFinalReport,
  createInitialState,
  previewDecision,
  tick,
  validateDecision,
  type SimState,
} from './engine'
import { buildCsv } from './report'
import { validateScenario } from './validateScenario'

// ─── Petit scénario de test ───
//   A (5 j) → B (7 j) → D (6 j)
//   A (5 j) → C (3 j, hors chemin critique) → D
// Planning de référence : 5 + 7 + 6 = 18 jours

const activity = (id: string, name: string, durationDays: number, plannedCost: number, deps: string[]): Activity => ({
  id,
  name,
  durationDays,
  plannedCost,
  actualCost: 0,
  progress: 0,
  status: 'a_faire',
  dependencies: deps.map((activityId) => ({ activityId, type: 'FS' as const })),
  requiredResourceIds: [],
})

const resource = (id: string, name: string, skillLevel: number): Resource => ({
  id,
  name,
  type: 'humaine',
  role: 'Test',
  dailyCost: 400,
  capacityPercent: 100,
  skillLevel,
  available: true,
})

const assignment = (resourceId: string, activityId: string, allocationPercent = 100): Assignment => ({
  id: `${resourceId}-${activityId}`,
  resourceId,
  activityId,
  allocationPercent,
})

const scenario: Scenario = {
  id: 'test',
  title: 'Scénario de test',
  description: '',
  difficulty: 'facile',
  totalBudget: 30000,
  deadlineDays: 25,
  tags: [],
  activities: [
    activity('A', 'Analyse', 5, 5000, []),
    activity('B', 'Développement', 7, 9000, ['A']),
    activity('C', 'Documentation', 3, 2000, ['A']),
    activity('D', 'Livraison', 6, 6000, ['B', 'C']),
  ],
  resources: [resource('r1', 'Alice', 3), resource('r2', 'Bob', 3)],
  assignments: [assignment('r1', 'A'), assignment('r1', 'B'), assignment('r2', 'C'), assignment('r2', 'D')],
}

const risks: Risk[] = [
  { id: 'k1', title: 'Retard fournisseur', description: '', category: 'planning', probability: 3, impact: 3, triggered: false },
  { id: 'k2', title: 'Défaut technique', description: '', category: 'technique', probability: 2, impact: 4, triggered: false },
]

/** Joue une simulation complète (reprend automatiquement après une pause) */
function play(seed: number, decisions: Decision[] = []): SimState {
  let s: SimState = { ...createInitialState(scenario, risks, seed), status: 'en_cours' }
  for (let guard = 0; s.status !== 'terminee' && guard < 400; guard++) {
    s = tick(s)
    if (s.status === 'en_pause') s = { ...s, status: 'en_cours' }
    for (const d of decisions.filter((x) => x.day === s.currentDay)) {
      if (validateDecision(s, d) === null) s = applyDecision(s, d)
    }
  }
  return s
}

const decision = (partial: Partial<Decision> & Pick<Decision, 'type'>): Decision => ({
  id: 'd',
  day: 0,
  label: 'test',
  source: 'manuelle',
  ...partial,
})

describe('Moteur de simulation', () => {
  it('démarre à zéro avec un planning de référence cohérent', () => {
    const s = createInitialState(scenario, risks, 1)
    expect(s.currentDay).toBe(0)
    expect(s.baselineEnd).toBe(18)
    expect(s.indicators.progressPercent).toBe(0)
    expect(s.indicators.budgetSpent).toBe(0)
  })

  it('est reproductible : même graine, mêmes résultats', () => {
    const a = play(42)
    const b = play(42)
    expect(a.indicators).toEqual(b.indicators)
    expect(a.events.map((e) => e.title)).toEqual(b.events.map((e) => e.title))
  })

  it('varie selon la graine (les aléas ne sont pas toujours les mêmes)', () => {
    const outcomes = new Set<string>()
    for (let seed = 1; seed <= 30; seed++) {
      const s = play(seed)
      outcomes.add(`${s.currentDay}-${Math.round(s.indicators.budgetSpent)}`)
    }
    expect(outcomes.size).toBeGreaterThan(3)
  })

  it('termine toujours le projet avec toutes les activités terminées', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const s = play(seed)
      expect(s.status).toBe('terminee')
      expect(s.activities.every((a) => a.status === 'terminee' && a.progress === 100)).toBe(true)
    }
  })

  it('respecte les dépendances : un successeur ne démarre pas avant la fin de son prédécesseur', () => {
    for (let seed = 1; seed <= 20; seed++) {
      const s = play(seed)
      for (const a of s.activities) {
        for (const dep of a.dependencies) {
          const pred = s.activities.find((x) => x.id === dep.activityId)
          expect(a.startDay).toBeGreaterThanOrEqual(pred?.endDay ?? Infinity)
        }
      }
    }
  })

  it("ne produit jamais de valeur invalide (NaN, infini)", () => {
    for (let seed = 1; seed <= 30; seed++) {
      const s = play(seed)
      for (const value of Object.values(s.indicators)) expect(Number.isFinite(value)).toBe(true)
      for (const a of s.activities) expect(Number.isFinite(a.actualCost)).toBe(true)
    }
  })

  it('mène au bilan final cohérent', () => {
    const report = buildFinalReport(play(7))
    expect(report.totalDays).toBeGreaterThan(0)
    expect(report.summary.length).toBeGreaterThan(20)
  })

  it('exporte un rapport CSV avec les sections attendues', () => {
    const csv = buildCsv(play(7))
    for (const section of ['INDICATEURS', 'ACTIVITES', 'EVENEMENTS', 'DECISIONS', 'SYNTHESE']) {
      expect(csv).toContain(section)
    }
  })
})

describe('Décisions', () => {
  const start = () => createInitialState(scenario, risks, 5)

  it('refuse une décision sur une activité inexistante', () => {
    expect(validateDecision(start(), decision({ type: 'accelerer_activite', targetActivityId: 'zzz' }))).not.toBeNull()
  })

  it('refuse une rallonge négative ou trop grande', () => {
    expect(validateDecision(start(), decision({ type: 'augmenter_budget', amount: -10 }))).not.toBeNull()
    expect(validateDecision(start(), decision({ type: 'augmenter_budget', amount: 999999 }))).not.toBeNull()
    expect(validateDecision(start(), decision({ type: 'augmenter_budget', amount: 5000 }))).toBeNull()
  })

  it('réduire le périmètre gagne du temps sur le chemin critique mais dégrade la qualité', () => {
    const preview = previewDecision(start(), decision({ type: 'reduire_perimetre', targetActivityId: 'B' }))
    expect(preview.delayDays).toBeLessThan(0)
    expect(preview.qualityDelta).toBeLessThan(0)
  })

  it("renforcer une activité hors chemin critique ne raccourcit pas le projet mais coûte de l'argent", () => {
    const preview = previewDecision(start(), decision({ type: 'ajouter_ressource', targetActivityId: 'C' }))
    expect(preview.delayDays).toBe(0)
    expect(preview.extraCost).toBeGreaterThan(0)
  })

  it('la rallonge augmente le budget total', () => {
    const s = applyDecision(start(), decision({ type: 'augmenter_budget', amount: 4000 }))
    expect(s.totalBudget).toBe(34000)
    expect(s.decisions).toHaveLength(1)
  })

  it('mitiger un risque diminue sa probabilité', () => {
    const s = applyDecision(start(), decision({ type: 'mitiger_risque', targetRiskId: 'k1' }))
    expect(s.risks.find((r) => r.id === 'k1')?.probability).toBe(1)
  })

  it("ne modifie pas l'état d'origine (fonctions pures)", () => {
    const before = start()
    const snapshot = JSON.stringify(before)
    applyDecision(before, decision({ type: 'reduire_perimetre', targetActivityId: 'B' }))
    tick({ ...before, status: 'en_cours' })
    expect(JSON.stringify(before)).toBe(snapshot)
  })
})

describe('Validation des scénarios créés', () => {
  const valid = {
    title: 'Mon scénario',
    totalBudget: 30000,
    deadlineDays: 25,
    activities: scenario.activities,
    resources: scenario.resources,
    assignments: scenario.assignments,
    risks,
  }

  it('accepte un scénario correct', () => {
    expect(validateScenario(valid).errors).toEqual([])
  })

  it('refuse un titre vide, un budget nul et aucune activité', () => {
    const result = validateScenario({ ...valid, title: ' ', totalBudget: 0, activities: [] })
    expect(result.errors.length).toBeGreaterThanOrEqual(3)
  })

  it('détecte une boucle de dépendances', () => {
    const looping = [
      { ...activity('A', 'A', 2, 100, ['B']) },
      { ...activity('B', 'B', 2, 100, ['A']) },
    ]
    const result = validateScenario({ ...valid, activities: looping, assignments: [] })
    expect(result.errors.some((e) => e.includes('boucle'))).toBe(true)
  })

  it('avertit quand le planning dépasse le délai', () => {
    const result = validateScenario({ ...valid, deadlineDays: 10 })
    expect(result.errors).toEqual([])
    expect(result.warnings.some((w) => w.includes('dépasse'))).toBe(true)
  })
})