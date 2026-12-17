import type { Activity, Resource, Scenario } from './project'

// ─── Risques et événements ───

export type RiskCategory =
  | 'technique'
  | 'budget'
  | 'ressource'
  | 'planning'
  | 'qualite'

export type Severity = 'faible' | 'moyenne' | 'elevee'

/** Un risque identifié, comme dans la partie 4 du plan (P × I = criticité) */
export interface Risk {
  id: string
  title: string
  description: string
  category: RiskCategory
  probability: number // 1 à 5
  impact: number // 1 à 5
  mitigation?: string // mesure préventive
  triggered: boolean
}

/** Un événement imprévu qui survient pendant la simulation */
export interface GameEvent {
  id: string
  day: number // jour de la simulation où il survient
  title: string
  description: string
  severity: Severity
  source: 'aleatoire' | 'regle' | 'risque' // aléatoire, fondé sur une règle, ou déclenché par un risque
  riskId?: string
  affectedActivityIds: string[]
  effects: Effect
  resolved: boolean
}

/** Effets chiffrés appliqués au projet */
export interface Effect {
  delayDays?: number
  extraCost?: number
  qualityDelta?: number // positif ou négatif
  riskDelta?: number
  blockedResourceIds?: string[]
}

// ─── Décisions ───

export type DecisionType =
  | 'ajouter_ressource'
  | 'reaffecter_ressource'
  | 'accelerer_activite' // crashing
  | 'reduire_perimetre'
  | 'augmenter_budget'
  | 'accepter_risque'
  | 'mitiger_risque'
  | 'reporter_activite'

export interface Decision {
  id: string
  day: number
  type: DecisionType
  label: string
  targetActivityId?: string
  targetResourceId?: string
  targetRiskId?: string // ← ligne à ajouter
  amount?: number // montant ou nombre de jours selon le type
  source: 'manuelle' | 'ia'
}

/** Instruction écrite en langage naturel, interprétée par l'IA (module Ollama).
 *  Elle doit être VALIDÉE par l'utilisateur avant exécution (critère d'acceptation du plan). */
export interface AiProposal {
  id: string
  rawText: string // ce que l'utilisateur a écrit
  interpretedDecision: Decision | null
  status: 'en_attente' | 'validee' | 'refusee' | 'invalide'
  explanation: string // explication de l'IA
  predictedEffects?: Effect
}

// ─── État et indicateurs de la simulation ───

export type SimulationStatus =
  | 'non_demarree'
  | 'en_cours'
  | 'en_pause'
  | 'terminee'

export type SimulationSpeed = 1 | 2 | 5 | 10

/** Les quatre dimensions demandées par la charte : délais, coûts, qualité, risques */
export interface Indicators {
  progressPercent: number // avancement global
  scheduleSlippageDays: number // retard (schedule slippage)
  budgetVariance: number // écart budgétaire (négatif = dépassement)
  budgetSpent: number
  quality: number // 0 à 100
  riskExposure: number // 0 à 100
  score: number // score global 0 à 100
}

/** Goulot détecté sur une ressource */
export interface Bottleneck {
  resourceId: string
  overloadPercent: number
  affectedActivityIds: string[]
}

export interface SimulationState {
  scenarioId: string
  status: SimulationStatus
  speed: SimulationSpeed
  currentDay: number
  activities: Activity[]
  resources: Resource[]
  risks: Risk[]
  events: GameEvent[]
  decisions: Decision[]
  indicators: Indicators
  bottlenecks: Bottleneck[]
  history: IndicatorSnapshot[] // pour les graphiques
}

/** Photo des indicateurs à un jour donné (courbes du tableau de bord) */
export interface IndicatorSnapshot {
  day: number
  indicators: Indicators
}

/** Bilan final affiché à la fin de la simulation */
export interface FinalReport {
  scenario: Pick<Scenario, 'id' | 'title'>
  totalDays: number
  finalIndicators: Indicators
  keyDecisions: Decision[]
  keyEvents: GameEvent[]
  bottlenecks: Bottleneck[]
  summary: string
}