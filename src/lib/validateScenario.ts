import type { Activity, Assignment, Resource } from '../types/project'
import type { Risk } from '../types/simulation'
import { computePlanning } from './planning'

export interface ScenarioData {
  title: string
  totalBudget: number
  deadlineDays: number
  activities: Activity[]
  resources: Resource[]
  assignments: Assignment[]
  risks: Risk[]
}

export interface ValidationResult {
  errors: string[]
  warnings: string[]
}

function hasCycle(activities: Activity[]): boolean {
  const byId = new Map(activities.map((a) => [a.id, a]))
  const state = new Map<string, 1 | 2>() // 1 = en cours de visite, 2 = terminé
  const visit = (id: string): boolean => {
    const s = state.get(id)
    if (s === 2) return false
    if (s === 1) return true
    state.set(id, 1)
    for (const dep of byId.get(id)?.dependencies ?? []) {
      if (byId.has(dep.activityId) && visit(dep.activityId)) return true
    }
    state.set(id, 2)
    return false
  }
  return activities.some((a) => visit(a.id))
}

export function validateScenario(d: ScenarioData): ValidationResult {
  const errors: string[] = []
  const warnings: string[] = []

  if (!d.title.trim()) errors.push('Le titre du scénario est obligatoire.')
  if (!(d.totalBudget > 0)) errors.push('Le budget doit être supérieur à 0.')
  if (!(d.deadlineDays > 0)) errors.push('Le délai doit être supérieur à 0 jour.')

  if (d.activities.length === 0) errors.push('Ajoute au moins une activité.')
  d.activities.forEach((a, i) => {
    const label = a.name.trim() ? `« ${a.name.trim()} »` : `n°${i + 1}`
    if (!a.name.trim()) errors.push(`L'activité ${label} n'a pas de nom.`)
    if (!(a.durationDays >= 1)) errors.push(`L'activité ${label} doit durer au moins 1 jour.`)
    if (a.plannedCost < 0) errors.push(`L'activité ${label} a un coût négatif.`)
  })
  if (hasCycle(d.activities)) {
    errors.push('Les dépendances forment une boucle : une activité dépend (indirectement) d’elle-même.')
  }

  d.resources.forEach((r, i) => {
    const label = r.name.trim() ? `« ${r.name.trim()} »` : `n°${i + 1}`
    if (!r.name.trim()) errors.push(`La ressource ${label} n'a pas de nom.`)
    if (r.dailyCost < 0) errors.push(`La ressource ${label} a un coût négatif.`)
    if (!(r.capacityPercent > 0)) errors.push(`La ressource ${label} doit avoir une capacité supérieure à 0 %.`)
  })

  d.risks.forEach((r, i) => {
    if (!r.title.trim()) errors.push(`Le risque n°${i + 1} n'a pas de titre.`)
  })

  if (errors.length === 0 || d.activities.length > 0) {
    const planned = d.activities.reduce((sum, a) => sum + a.plannedCost, 0)
    if (planned > d.totalBudget) warnings.push('Le coût prévu des activités dépasse déjà le budget.')
    if (!hasCycle(d.activities)) {
      const planning = computePlanning(d.activities)
      if (planning.totalDays > d.deadlineDays) {
        warnings.push(`Le planning (${Math.ceil(planning.totalDays)} j) dépasse déjà le délai (${d.deadlineDays} j).`)
      }
    }
    const withoutResource = d.activities.filter(
      (a) => a.name.trim() && !d.assignments.some((x) => x.activityId === a.id),
    )
    if (withoutResource.length > 0) {
      warnings.push(`${withoutResource.length} activité(s) n'ont aucune ressource affectée.`)
    }
  }
  if (d.risks.length === 0) warnings.push("Sans risque, aucun événement lié aux risques ne surviendra pendant la simulation.")

  return { errors, warnings }
}