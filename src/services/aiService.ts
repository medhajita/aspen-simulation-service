import { buildLabel } from '../lib/decisions'
import { previewDecision, validateDecision, type SimState } from '../lib/engine'
import type { AiProposal, Decision, Effect } from '../types/simulation'
import { api, delay, USE_MOCK } from './api'

// ─── Outils de lecture du texte ───

const normalize = (text: string) =>
  text
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')

function keywords(text: string): string[] {
  return normalize(text)
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4)
}

function bestMatch<T>(text: string, items: T[], label: (item: T) => string): T | undefined {
  const t = normalize(text)
  let best: T | undefined
  let bestScore = 0
  for (const item of items) {
    const score = keywords(label(item)).filter((w) => t.includes(w)).length
    if (score > bestScore) {
      best = item
      bestScore = score
    }
  }
  return best
}

function parseAmount(text: string): number | undefined {
  const match = normalize(text).match(/(\d[\d\s.,]*)\s*(k|keur|euros?|€)?/)
  if (!match) return undefined
  let raw = match[1].replace(/\s/g, '')
  if (/^\d{1,3}(\.\d{3})+$/.test(raw)) raw = raw.replace(/\./g, '')
  const value = parseFloat(raw.replace(',', '.'))
  if (Number.isNaN(value)) return undefined
  return match[2]?.startsWith('k') ? value * 1000 : value
}

interface Parsed {
  decision: Omit<Decision, 'id' | 'day' | 'source'> | null
  explanation: string
}

/** Interprète une phrase en français (mode démonstration, sans le vrai modèle IA) */
function parseInstruction(text: string, sim: SimState): Parsed {
  const t = normalize(text)
  const open = sim.activities.filter((a) => a.status !== 'terminee')

  const activity =
    bestMatch(text, open, (a) => a.name) ??
    [...open].sort(
      (x, y) => y.durationDays * (1 - y.progress / 100) - x.durationDays * (1 - x.progress / 100),
    )[0]

  if (/budget|enveloppe|rallonge/.test(t)) {
    const amount = parseAmount(text)
    if (!amount) {
      return { decision: null, explanation: 'Je comprends une demande de budget, mais je ne trouve pas de montant. Précise-le, par exemple « ajoute 5000 euros au budget ».' }
    }
    return {
      decision: { type: 'augmenter_budget', label: buildLabel({ type: 'augmenter_budget', amount }, {}), amount },
      explanation: `J'ai compris : demander une rallonge budgétaire de ${amount} €.`,
    }
  }

  if (/reaffect|transfer|deplace/.test(t)) {
    const resource = bestMatch(text, sim.resources, (r) => `${r.name} ${r.role ?? ''}`)
    if (!resource || !activity) {
      return { decision: null, explanation: 'Je ne trouve pas la ressource ou l’activité concernée. Cite leurs noms, par exemple « réaffecte Hugo sur le frontend ».' }
    }
    const decision = { type: 'reaffecter_ressource' as const, targetActivityId: activity.id, targetResourceId: resource.id, amount: 50 }
    return {
      decision: { ...decision, label: buildLabel(decision, { activity: activity.name, resource: resource.name }) },
      explanation: `J'ai compris : affecter ${resource.name} à « ${activity.name} » à 50 % de son temps.`,
    }
  }

  if (/risque|mitig|attenu|prevent|securis/.test(t)) {
    const candidates = sim.risks.filter((r) => !r.triggered)
    const risk =
      bestMatch(text, candidates, (r) => r.title) ??
      [...candidates].sort((x, y) => y.probability * y.impact - x.probability * x.impact)[0]
    if (!risk) return { decision: null, explanation: 'Aucun risque ne peut encore être mitigé.' }
    const decision = { type: 'mitiger_risque' as const, targetRiskId: risk.id }
    return {
      decision: { ...decision, label: buildLabel(decision, { risk: risk.title }) },
      explanation: `J'ai compris : mettre en place une mesure préventive sur le risque « ${risk.title} ».`,
    }
  }

  if (!activity) {
    return { decision: null, explanation: 'Toutes les activités sont terminées : il n’y a plus rien à décider.' }
  }

  if (/reduis|reduire|retire|supprime|perimetre|simplifi/.test(t)) {
    const decision = { type: 'reduire_perimetre' as const, targetActivityId: activity.id }
    return {
      decision: { ...decision, label: buildLabel(decision, { activity: activity.name }) },
      explanation: `J'ai compris : réduire le périmètre de « ${activity.name} ».`,
    }
  }

  if (/accel|rattrap|plus vite|heures sup|urgence/.test(t)) {
    const decision = { type: 'accelerer_activite' as const, targetActivityId: activity.id }
    return {
      decision: { ...decision, label: buildLabel(decision, { activity: activity.name }) },
      explanation: `J'ai compris : accélérer « ${activity.name} » avec des heures supplémentaires.`,
    }
  }

  if (/ajout|renfort|embauch|recrut|ressource|personne|equipe|aide/.test(t)) {
    const decision = { type: 'ajouter_ressource' as const, targetActivityId: activity.id }
    return {
      decision: { ...decision, label: buildLabel(decision, { activity: activity.name }) },
      explanation: `J'ai compris : ajouter un renfort sur « ${activity.name} ».`,
    }
  }

  return {
    decision: null,
    explanation:
      'Je n’ai pas compris cette instruction. Essaie par exemple : « ajoute un renfort sur le backend », « accélère les tests » ou « mitige le risque de sécurité ».',
  }
}

// ─── Service ───

function toProposal(rawText: string, sim: SimState, parsed: Parsed): AiProposal {
  const id = `ai-${Date.now()}`
  if (!parsed.decision) {
    return { id, rawText, interpretedDecision: null, status: 'invalide', explanation: parsed.explanation }
  }
  const decision: Decision = { ...parsed.decision, id, day: sim.currentDay, source: 'ia' }
  // Contrôle avant exécution : l'instruction doit être applicable
  const error = validateDecision(sim, decision)
  if (error) {
    return { id, rawText, interpretedDecision: decision, status: 'invalide', explanation: error }
  }
  const preview = previewDecision(sim, decision)
  const predictedEffects: Effect = {
    delayDays: preview.delayDays,
    extraCost: preview.extraCost,
    qualityDelta: preview.qualityDelta,
  }
  return { id, rawText, interpretedDecision: decision, status: 'en_attente', explanation: parsed.explanation, predictedEffects }
}

export const aiService = {
  async interpret(text: string, sim: SimState): Promise<AiProposal> {
    if (USE_MOCK) {
      await delay(700)
      return toProposal(text, sim, parseInstruction(text, sim))
    }
    // Contrat à convenir avec le backend : POST /ai/interpret -> { decision, explanation }
    const { data } = await api.post<{ decision: Parsed['decision']; explanation: string }>('/ai/interpret', {
      text,
      scenarioId: sim.scenarioId,
      day: sim.currentDay,
    })
    return toProposal(text, sim, data)
  },
}