import type { Activity, Assignment, Scenario } from '../types/project'
import type {
  Bottleneck,
  Decision,
  Effect,
  FinalReport,
  GameEvent,
  Indicators,
  Risk,
  Severity,
  SimulationState,
} from '../types/simulation'
import { money } from './format'
import { computePlanning } from './planning'

// ─── État du moteur ───

export interface BlockedResource {
  resourceId: string
  untilDay: number
  eventId: string
}

/** SimulationState du plan + les données internes dont le moteur a besoin */
export interface SimState extends SimulationState {
  scenarioTitle: string
  deadlineDays: number
  totalBudget: number
  baselineEnd: number // fin prévue au départ (jours)
  projectedEnd: number // fin estimée à l'instant T (jours)
  quality: number // 0 à 100
  assignments: Assignment[]
  baseDurations: Record<string, number>
  speedBoost: Record<string, number> // renforts décidés par l'utilisateur
  blocks: BlockedResource[]
  unallocatedCost: number // coûts qui ne se rattachent à aucune activité
  rng: number // état du générateur aléatoire (résultats reproductibles)
  newEventIds: string[] // événements survenus lors du dernier jour simulé
}

export interface DecisionPreview {
  delayDays: number // négatif = gain de temps
  extraCost: number
  budgetDelta: number
  qualityDelta: number
  scoreDelta: number
}

const MAX_BOOST = 1.75
const EPS = 1e-6

const clamp = (value: number, min = 0, max = 100) => Math.min(max, Math.max(min, value))

// ─── Générateur aléatoire (même graine = même simulation) ───

interface Rng {
  next: () => number
  seed: () => number
}

function makeRng(seed: number): Rng {
  let s = seed >>> 0
  return {
    next() {
      s = (s + 0x6d2b79f5) >>> 0
      let r = Math.imul(s ^ (s >>> 15), 1 | s)
      r = (r + Math.imul(r ^ (r >>> 7), 61 | r)) ^ r
      return ((r ^ (r >>> 14)) >>> 0) / 4294967296
    },
    seed: () => s,
  }
}

function pick<T>(items: T[], rng: Rng): T {
  return items[Math.floor(rng.next() * items.length)]
}

function hashString(text: string): number {
  let h = 2166136261
  for (let i = 0; i < text.length; i++) {
    h ^= text.charCodeAt(i)
    h = Math.imul(h, 16777619)
  }
  return h >>> 0
}

// ─── Utilitaires ───

function assignmentsFor(s: SimState, a: Activity): { resourceId: string; allocationPercent: number }[] {
  const list = s.assignments.filter((x) => x.activityId === a.id)
  if (list.length > 0) return list
  return a.requiredResourceIds.map((resourceId) => ({ resourceId, allocationPercent: 100 }))
}

export function totalSpent(s: SimState): number {
  return s.activities.reduce((sum, a) => sum + a.actualCost, 0) + s.unallocatedCost
}

/** Fin estimée : on replanifie le travail restant avec les dépendances */
function projectEnd(s: SimState): number {
  const remaining = s.activities.map((a) => ({
    ...a,
    durationDays:
      a.status === 'terminee' ? 0 : (a.durationDays * (1 - a.progress / 100)) / (s.speedBoost[a.id] ?? 1),
  }))
  return s.currentDay + Math.ceil(computePlanning(remaining).totalDays - EPS)
}

function computeIndicators(s: SimState): Indicators {
  const totalBase = s.activities.reduce((sum, a) => sum + (s.baseDurations[a.id] ?? 0), 0) || 1
  const done = s.activities.reduce((sum, a) => sum + (a.progress / 100) * (s.baseDurations[a.id] ?? 0), 0)
  const spent = totalSpent(s)
  const earned = s.activities.reduce((sum, a) => sum + (a.plannedCost * a.progress) / 100, 0)
  const remainingCost = s.activities.reduce((sum, a) => sum + (a.plannedCost * (100 - a.progress)) / 100, 0)

  const slippage = s.projectedEnd - s.baselineEnd
  const overDeadline = Math.max(0, s.projectedEnd - s.deadlineDays)
  const scheduleScore = clamp(
    100 - (overDeadline / s.deadlineDays) * 250 - (Math.max(0, slippage) / s.deadlineDays) * 30,
  )

  const forecastCost = spent + remainingCost
  const budgetScore = clamp(100 - Math.max(0, forecastCost / s.totalBudget - 1) * 250)

  const open = s.risks.filter((r) => !r.triggered)
  const riskExposure = s.risks.length
    ? clamp((open.reduce((sum, r) => sum + r.probability * r.impact, 0) / (25 * s.risks.length)) * 100)
    : 0

  const score = Math.round(
    0.3 * scheduleScore + 0.3 * budgetScore + 0.25 * s.quality + 0.15 * (100 - riskExposure),
  )

  return {
    progressPercent: (done / totalBase) * 100,
    scheduleSlippageDays: slippage,
    budgetVariance: earned - spent,
    budgetSpent: spent,
    quality: s.quality,
    riskExposure,
    score,
  }
}

// ─── Création de la simulation ───

export function createInitialState(scenario: Scenario, risks: Risk[], seed?: number): SimState {
  const activities: Activity[] = structuredClone(scenario.activities).map((a) => ({
    ...a,
    progress: 0,
    actualCost: 0,
    status: 'a_faire' as const,
    startDay: undefined,
    endDay: undefined,
  }))
  const baseline = Math.ceil(computePlanning(activities).totalDays - EPS)

  const s: SimState = {
    scenarioId: scenario.id,
    status: 'non_demarree',
    speed: 1,
    currentDay: 0,
    activities,
    resources: structuredClone(scenario.resources).map((r) => ({ ...r, available: true })),
    risks: structuredClone(risks).map((r) => ({ ...r, triggered: false })),
    events: [],
    decisions: [],
    indicators: {
      progressPercent: 0,
      scheduleSlippageDays: 0,
      budgetVariance: 0,
      budgetSpent: 0,
      quality: 90,
      riskExposure: 0,
      score: 0,
    },
    bottlenecks: [],
    history: [],
    scenarioTitle: scenario.title,
    deadlineDays: scenario.deadlineDays,
    totalBudget: scenario.totalBudget,
    baselineEnd: baseline,
    projectedEnd: baseline,
    quality: 90,
    assignments: structuredClone(scenario.assignments),
    baseDurations: Object.fromEntries(activities.map((a) => [a.id, a.durationDays])),
    speedBoost: {},
    blocks: [],
    unallocatedCost: 0,
    rng: seed ?? hashString(scenario.id),
    newEventIds: [],
  }
  s.indicators = computeIndicators(s)
  s.history = [{ day: 0, indicators: s.indicators }]
  return s
}

// ─── Événements ───

interface EventDraft {
  title: string
  description: string
  severity: Severity
  source: GameEvent['source']
  riskId?: string
  affected: string[]
  effects: Effect
  blockDays?: number
}

function commitEvent(s: SimState, draft: EventDraft, eventDay: number): GameEvent {
  const event: GameEvent = {
    id: `ev-${s.events.length + 1}`,
    day: eventDay,
    title: draft.title,
    description: draft.description,
    severity: draft.severity,
    source: draft.source,
    riskId: draft.riskId,
    affectedActivityIds: draft.affected,
    effects: draft.effects,
    resolved: !draft.effects.blockedResourceIds?.length,
  }
  s.events.push(event)

  const fx = draft.effects
  const targets = s.activities.filter((a) => draft.affected.includes(a.id) && a.status !== 'terminee')

  if (fx.delayDays) {
    for (const a of targets) {
      const left = Math.max(0.02, 1 - a.progress / 100)
      a.durationDays = Math.max(1, a.durationDays + fx.delayDays / left)
    }
  }
  if (fx.extraCost) {
    const first = targets[0]
    if (first) first.actualCost += fx.extraCost
    else s.unallocatedCost += fx.extraCost
  }
  if (fx.qualityDelta) s.quality = clamp(s.quality + fx.qualityDelta)
  for (const resourceId of fx.blockedResourceIds ?? []) {
    s.blocks.push({ resourceId, untilDay: eventDay + (draft.blockDays ?? 2), eventId: event.id })
    const r = s.resources.find((x) => x.id === resourceId)
    if (r) r.available = false
  }
  return event
}

function riskEvent(s: SimState, risk: Risk, open: Activity[], rng: Rng): EventDraft {
  const running = open.filter((a) => a.status === 'en_cours' || a.status === 'bloquee')
  const target = pick(running.length ? running : open, rng)
  const impact = risk.impact
  const budget = s.totalBudget
  const severity: Severity = impact >= 5 ? 'elevee' : impact >= 3 ? 'moyenne' : 'faible'
  const base = {
    title: `Risque réalisé : ${risk.title}`,
    description: risk.description,
    severity,
    source: 'risque' as const,
    riskId: risk.id,
    affected: [target.id],
  }

  switch (risk.category) {
    case 'technique':
      return {
        ...base,
        effects: {
          delayDays: Math.ceil(impact * 0.8),
          extraCost: Math.round(budget * 0.01 * impact),
          qualityDelta: -Math.round(impact * 1.2),
        },
      }
    case 'budget':
      return {
        ...base,
        effects: { extraCost: Math.round(budget * 0.02 * impact), delayDays: Math.floor(impact / 3) },
      }
    case 'ressource': {
      const ids = [...new Set(open.flatMap((a) => assignmentsFor(s, a).map((n) => n.resourceId)))]
      const resourceId = pick(ids.length ? ids : s.resources.map((r) => r.id), rng)
      const name = s.resources.find((r) => r.id === resourceId)?.name ?? resourceId
      return {
        ...base,
        description: `${risk.description} ${name} est indisponible pendant ${impact} jours.`,
        effects: { blockedResourceIds: [resourceId] },
        blockDays: impact,
      }
    }
    case 'planning':
      return {
        ...base,
        effects: { delayDays: Math.ceil(impact * 1.4), extraCost: Math.round(budget * 0.005 * impact) },
      }
    case 'qualite':
      return {
        ...base,
        effects: {
          qualityDelta: -impact * 3,
          extraCost: Math.round(budget * 0.01 * impact),
          delayDays: 1,
        },
      }
  }
}

function randomEvent(s: SimState, open: Activity[], rng: Rng): EventDraft {
  const target = pick(open, rng)
  const budget = s.totalBudget
  const common = { source: 'aleatoire' as const, affected: [target.id] }

  const pool: (() => EventDraft)[] = [
    () => ({
      ...common,
      title: "Absence d'un membre de l'équipe",
      description: `Une absence imprévue ralentit « ${target.name} ».`,
      severity: 'faible',
      effects: { delayDays: 1 },
    }),
    () => ({
      ...common,
      title: "Retard d'un fournisseur",
      description: `Une livraison nécessaire à « ${target.name} » arrive en retard.`,
      severity: 'moyenne',
      effects: { delayDays: 2, extraCost: Math.round(budget * 0.01) },
    }),
    () => ({
      ...common,
      title: 'Anomalie découverte tardivement',
      description: `Un défaut est détecté dans « ${target.name} » et doit être corrigé.`,
      severity: 'moyenne',
      effects: { delayDays: 2, qualityDelta: -4 },
    }),
    () => ({
      ...common,
      title: 'Bonne surprise : outil adapté trouvé',
      description: `Un outil existant simplifie une partie de « ${target.name} ».`,
      severity: 'faible',
      effects: { delayDays: -1, qualityDelta: 2 },
    }),
    () => {
      const ids = assignmentsFor(s, target).map((n) => n.resourceId)
      if (ids.length === 0) {
        return { ...common, title: 'Imprévu mineur', description: 'Un petit contretemps ralentit le projet.', severity: 'faible', effects: { delayDays: 1 } }
      }
      const resourceId = pick(ids, rng)
      const name = s.resources.find((r) => r.id === resourceId)?.name ?? resourceId
      return {
        ...common,
        title: 'Panne ou indisponibilité',
        description: `${name} est indisponible pendant 2 jours.`,
        severity: 'moyenne',
        effects: { blockedResourceIds: [resourceId] },
        blockDays: 2,
      }
    },
  ]
  return pick(pool, rng)()
}

export function isPositiveEffect(fx: Effect): boolean {
  const bad =
    (fx.delayDays ?? 0) > 0 ||
    (fx.extraCost ?? 0) > 0 ||
    (fx.qualityDelta ?? 0) < 0 ||
    (fx.blockedResourceIds?.length ?? 0) > 0
  const good = (fx.delayDays ?? 0) < 0 || (fx.qualityDelta ?? 0) > 0
  return good && !bad
}

// ─── Avancement d'un jour ───

export function tick(prev: SimState): SimState {
  if (prev.status === 'terminee') return prev
  const s = structuredClone(prev)
  const rng = makeRng(s.rng)
  const day = s.currentDay
  s.newEventIds = []

  // 1. Fin des indisponibilités
  const stillBlocked: BlockedResource[] = []
  for (const b of s.blocks) {
    if (day >= b.untilDay) {
      const ev = s.events.find((e) => e.id === b.eventId)
      if (ev) ev.resolved = true
    } else {
      stillBlocked.push(b)
    }
  }
  s.blocks = stillBlocked
  for (const r of s.resources) r.available = !s.blocks.some((b) => b.resourceId === r.id)

  // 2. Quelles activités peuvent travailler aujourd'hui ?
  const byId = new Map(s.activities.map((a) => [a.id, a]))
  const resById = new Map(s.resources.map((r) => [r.id, r]))
  const active: Activity[] = []
  const idle: Activity[] = []

  for (const a of s.activities) {
    if (a.status === 'terminee') continue
    if (a.startDay === undefined) {
      const ready = a.dependencies.every((dep) => {
        const pred = byId.get(dep.activityId)
        if (!pred) return true
        const lag = dep.lagDays ?? 0
        if (dep.type === 'SS') return pred.startDay !== undefined && day >= pred.startDay + lag
        return pred.status === 'terminee' && pred.endDay !== undefined && day >= pred.endDay + lag
      })
      if (!ready) {
        a.status = 'a_faire'
        continue
      }
    }
    const blocked = assignmentsFor(s, a).some((n) => resById.get(n.resourceId)?.available === false)
    if (blocked) {
      a.status = 'bloquee'
      if (a.startDay !== undefined) idle.push(a)
      continue
    }
    a.status = 'en_cours'
    if (a.startDay === undefined) a.startDay = day
    active.push(a)
  }

  // 3. Charge des ressources et goulots
  const load = new Map<string, number>()
  for (const a of active) {
    for (const n of assignmentsFor(s, a)) {
      load.set(n.resourceId, (load.get(n.resourceId) ?? 0) + n.allocationPercent)
    }
  }
  const bottlenecks: Bottleneck[] = []
  for (const [resourceId, total] of load) {
    if (total > 100) {
      bottlenecks.push({
        resourceId,
        overloadPercent: total - 100,
        affectedActivityIds: active
          .filter((a) => assignmentsFor(s, a).some((n) => n.resourceId === resourceId))
          .map((a) => a.id),
      })
    }
  }
  s.bottlenecks = bottlenecks

  // 4. Avancement et coûts
  for (const a of idle) {
    a.actualCost += (a.plannedCost / s.baseDurations[a.id]) * 0.3 // ressources payées mais inactives
  }
  for (const a of active) {
    const needs = assignmentsFor(s, a)
    let speed = 1
    if (needs.length > 0) {
      let skill = 0
      let constraint = 1
      for (const n of needs) {
        const r = resById.get(n.resourceId)
        if (!r) {
          skill += 1
          continue
        }
        skill += 0.7 + r.skillLevel * 0.1
        const overload = Math.min(1, 100 / (load.get(r.id) ?? 100))
        constraint = Math.min(constraint, (r.capacityPercent / 100) * overload)
      }
      speed = (skill / needs.length) * constraint
    }
    const boost = s.speedBoost[a.id] ?? 1
    speed *= boost

    const delta = (100 / a.durationDays) * speed
    const used = delta > 0 ? Math.min(1, (100 - a.progress) / delta) : 1
    const burn = (a.plannedCost / s.baseDurations[a.id]) * (1 + (boost - 1) * 1.5)
    a.actualCost += burn * used
    a.progress += delta
    if (a.progress >= 100 - EPS) {
      a.progress = 100
      a.status = 'terminee'
      a.endDay = day + 1
    }
  }

  // 5. Événements (risques, règles, aléas)
  const open = s.activities.filter((a) => a.status !== 'terminee')
  const created: GameEvent[] = []
  if (open.length > 0) {
    for (const risk of s.risks) {
      if (risk.triggered) continue
      const total = Math.min(0.9, risk.probability * 0.14)
      const daily = 1 - Math.pow(1 - total, 1 / s.deadlineDays)
      if (rng.next() < daily) {
        risk.triggered = true
        created.push(commitEvent(s, riskEvent(s, risk, open, rng), day + 1))
      }
    }

    if (day + 1 === Math.round(s.deadlineDays * 0.4)) {
      const biggest = [...open].sort(
        (x, y) => y.durationDays * (1 - y.progress / 100) - x.durationDays * (1 - x.progress / 100),
      )[0]
      created.push(
        commitEvent(
          s,
          {
            title: 'Changement de besoin demandé par le client',
            description: 'Le client modifie une partie du périmètre en cours de projet.',
            severity: 'moyenne',
            source: 'regle',
            affected: [biggest.id],
            effects: { delayDays: 2, extraCost: Math.round(s.totalBudget * 0.02), qualityDelta: -2 },
          },
          day + 1,
        ),
      )
    }

    if (rng.next() < 0.03) {
      created.push(commitEvent(s, randomEvent(s, open, rng), day + 1))
    }
  }
  s.newEventIds = created.map((e) => e.id)

  // 6. Fin de journée
  s.currentDay = day + 1
  s.projectedEnd = projectEnd(s)
  s.indicators = computeIndicators(s)
  s.history.push({ day: s.currentDay, indicators: s.indicators })
  s.rng = rng.seed()

  if (s.activities.every((a) => a.status === 'terminee') || s.currentDay >= s.deadlineDays * 2) {
    s.status = 'terminee'
  } else if (created.some((e) => e.severity === 'elevee') && s.status === 'en_cours') {
    s.status = 'en_pause' // événement majeur : on laisse le temps de réagir
  }
  return s
}

// ─── Décisions ───

export function validateDecision(s: SimState, d: Decision): string | null {
  if (s.status === 'terminee') return 'La simulation est terminée.'

  const needsActivity =
    d.type === 'ajouter_ressource' ||
    d.type === 'accelerer_activite' ||
    d.type === 'reduire_perimetre' ||
    d.type === 'reaffecter_ressource'

  if (needsActivity) {
    const act = s.activities.find((a) => a.id === d.targetActivityId)
    if (!act) return 'Choisis une activité existante.'
    if (act.status === 'terminee') return `L'activité « ${act.name} » est déjà terminée.`
    const remainingDays = act.durationDays * (1 - act.progress / 100)
    if (d.type === 'ajouter_ressource' && (s.speedBoost[act.id] ?? 1) >= MAX_BOOST) {
      return 'Cette activité a déjà le maximum de renforts.'
    }
    if (d.type === 'accelerer_activite' && remainingDays < 2) {
      return "Il reste moins de 2 jours de travail : accélérer n'apporterait rien."
    }
    if (d.type === 'reduire_perimetre' && remainingDays < 2) {
      return 'Il reste trop peu de travail pour réduire le périmètre.'
    }
    if (d.type === 'reaffecter_ressource' && !s.resources.some((r) => r.id === d.targetResourceId)) {
      return 'Choisis une ressource existante.'
    }
  }

  if (d.type === 'augmenter_budget') {
    const amount = d.amount ?? 0
    if (amount <= 0) return 'Indique un montant positif.'
    if (amount > s.totalBudget * 0.5) return 'Le montant dépasse 50 % du budget actuel.'
  }

  if (d.type === 'mitiger_risque') {
    const risk = s.risks.find((r) => r.id === d.targetRiskId)
    if (!risk) return 'Choisis un risque existant.'
    if (risk.triggered) return "Ce risque s'est déjà réalisé."
    if (risk.probability <= 1) return 'La probabilité de ce risque est déjà minimale.'
  }
  return null
}

export function applyDecision(prev: SimState, decision: Decision): SimState {
  const s = structuredClone(prev)
  const act = s.activities.find((a) => a.id === decision.targetActivityId)

  switch (decision.type) {
    case 'ajouter_ressource':
      if (!act) break
      s.speedBoost[act.id] = Math.min(MAX_BOOST, (s.speedBoost[act.id] ?? 1) + 0.25)
      act.actualCost += Math.round(act.plannedCost * 0.02) // intégration du renfort
      s.quality = clamp(s.quality - 1)
      break

    case 'accelerer_activite':
      if (!act) break
      act.durationDays = Math.max(1, act.durationDays * 0.8)
      act.actualCost += Math.round(act.plannedCost * 0.15 * (1 - act.progress / 100)) // heures supplémentaires
      s.quality = clamp(s.quality - 4)
      break

    case 'reduire_perimetre':
      if (!act) break
      act.durationDays = Math.max(1, act.durationDays * 0.7)
      s.quality = clamp(s.quality - 8)
      break

    case 'reaffecter_ressource': {
      const resourceId = decision.targetResourceId
      if (!act || !resourceId) break
      const allocation = decision.amount ?? 50
      if (!s.assignments.some((x) => x.activityId === act.id)) {
        for (const n of assignmentsFor(s, act)) {
          s.assignments.push({
            id: `base-${act.id}-${n.resourceId}`,
            resourceId: n.resourceId,
            activityId: act.id,
            allocationPercent: n.allocationPercent,
          })
        }
      }
      s.assignments.push({
        id: `dec-${s.decisions.length + 1}-${resourceId}`,
        resourceId,
        activityId: act.id,
        allocationPercent: allocation,
      })
      s.speedBoost[act.id] = Math.min(MAX_BOOST, (s.speedBoost[act.id] ?? 1) + 0.2 * (allocation / 50))
      break
    }

    case 'augmenter_budget':
      s.totalBudget += decision.amount ?? 0
      break

    case 'mitiger_risque': {
      const risk = s.risks.find((r) => r.id === decision.targetRiskId)
      if (!risk) break
      risk.probability = Math.max(1, risk.probability - 2)
      s.unallocatedCost += Math.round(s.totalBudget * 0.015)
      break
    }

    default:
      break
  }

  s.decisions.push({ ...decision, day: s.currentDay })
  s.projectedEnd = projectEnd(s)
  s.indicators = computeIndicators(s)
  s.history[s.history.length - 1] = { day: s.currentDay, indicators: s.indicators }
  return s
}

/** Simule la décision sur une copie pour montrer ses effets avant de l'appliquer */
export function previewDecision(prev: SimState, decision: Decision): DecisionPreview {
  const next = applyDecision(prev, decision)
  return {
    delayDays: next.projectedEnd - prev.projectedEnd,
    extraCost: Math.round(totalSpent(next) - totalSpent(prev)),
    budgetDelta: next.totalBudget - prev.totalBudget,
    qualityDelta: Math.round((next.quality - prev.quality) * 10) / 10,
    scoreDelta: next.indicators.score - prev.indicators.score,
  }
}

// ─── Bilan final ───

export function buildFinalReport(s: SimState): FinalReport {
  const ind = s.indicators
  const finished = s.activities.every((a) => a.status === 'terminee')
  const gap = s.currentDay - s.deadlineDays
  const parts: string[] = []

  if (finished) {
    parts.push(
      gap <= 0
        ? `Le projet s'est terminé au jour ${s.currentDay}, ${-gap} jour(s) avant le délai cible de ${s.deadlineDays} jours.`
        : `Le projet s'est terminé au jour ${s.currentDay}, soit ${gap} jour(s) après le délai cible de ${s.deadlineDays} jours.`,
    )
  } else {
    parts.push(
      `La simulation s'est arrêtée au jour ${s.currentDay} avant la fin du projet (avancement : ${Math.round(ind.progressPercent)} %).`,
    )
  }

  const spent = ind.budgetSpent
  parts.push(
    spent <= s.totalBudget
      ? `Le coût s'élève à ${money.format(spent)} pour un budget de ${money.format(s.totalBudget)} : le budget est respecté.`
      : `Le coût s'élève à ${money.format(spent)} pour un budget de ${money.format(s.totalBudget)} : dépassement de ${money.format(spent - s.totalBudget)}.`,
  )

  parts.push(
    ind.quality >= 75
      ? `La qualité reste bonne (${Math.round(ind.quality)} / 100).`
      : `La qualité est dégradée (${Math.round(ind.quality)} / 100) : les arbitrages ont eu un coût.`,
  )

  const triggered = s.risks.filter((r) => r.triggered).length
  parts.push(`${triggered} risque(s) sur ${s.risks.length} se sont réalisés et ${s.decisions.length} décision(s) ont été prises.`)

  return {
    scenario: { id: s.scenarioId, title: s.scenarioTitle },
    totalDays: s.currentDay,
    finalIndicators: ind,
    keyDecisions: s.decisions,
    keyEvents: s.events.filter((e) => e.severity !== 'faible'),
    bottlenecks: s.bottlenecks,
    summary: parts.join(' '),
  }
}