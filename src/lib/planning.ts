import type { Activity, Assignment } from '../types/project'

export interface PlannedActivity {
  start: number
  end: number
  slack: number // marge en jours
  critical: boolean
}

export interface Planning {
  items: Record<string, PlannedActivity>
  totalDays: number
}

export function computePlanning(activities: Activity[]): Planning {
  const byId = new Map(activities.map((a) => [a.id, a]))

  // Passe avant : dates au plus tôt
  const es = new Map<string, number>()
  const visiting = new Set<string>()

  const earliestStart = (id: string): number => {
    const cached = es.get(id)
    if (cached !== undefined) return cached
    if (visiting.has(id)) return 0 // protection contre un cycle
    visiting.add(id)

    let start = 0
    const activity = byId.get(id)
    if (activity) {
      for (const dep of activity.dependencies) {
        const pred = byId.get(dep.activityId)
        if (!pred) continue
        const lag = dep.lagDays ?? 0
        const predStart = earliestStart(pred.id)
        const candidate = dep.type === 'SS' ? predStart + lag : predStart + pred.durationDays + lag
        if (candidate > start) start = candidate
      }
    }

    visiting.delete(id)
    es.set(id, start)
    return start
  }

  let totalDays = 0
  for (const a of activities) {
    totalDays = Math.max(totalDays, earliestStart(a.id) + a.durationDays)
  }

  // Passe arrière : dates au plus tard
  const successors = new Map<string, { id: string; type: 'FS' | 'SS'; lag: number }[]>()
  for (const a of activities) {
    for (const dep of a.dependencies) {
      if (!byId.has(dep.activityId)) continue
      const list = successors.get(dep.activityId) ?? []
      list.push({ id: a.id, type: dep.type, lag: dep.lagDays ?? 0 })
      successors.set(dep.activityId, list)
    }
  }

  const ls = new Map<string, number>()
  const visitingBack = new Set<string>()

  const latestStart = (id: string): number => {
    const cached = ls.get(id)
    if (cached !== undefined) return cached
    const activity = byId.get(id)
    if (!activity) return 0
    if (visitingBack.has(id)) return earliestStart(id)
    visitingBack.add(id)

    let latestFinish = totalDays
    for (const succ of successors.get(id) ?? []) {
      const succLatestStart = latestStart(succ.id)
      const bound =
        succ.type === 'SS'
          ? succLatestStart - succ.lag + activity.durationDays
          : succLatestStart - succ.lag
      if (bound < latestFinish) latestFinish = bound
    }

    visitingBack.delete(id)
    const value = latestFinish - activity.durationDays
    ls.set(id, value)
    return value
  }

  const items: Record<string, PlannedActivity> = {}
  for (const a of activities) {
    const start = earliestStart(a.id)
    const slack = latestStart(a.id) - start
    items[a.id] = {
      start,
      end: start + a.durationDays,
      slack,
      critical: slack <= 0,
    }
  }

  return { items, totalDays }
}

/** Charge maximale (en %) d'une ressource sur un même jour */
export function resourcePeakLoad(
  resourceId: string,
  assignments: Assignment[],
  planning: Planning,
): number {
  const mine = assignments.filter((a) => a.resourceId === resourceId && planning.items[a.activityId])
  let peak = 0
  for (let day = 0; day < planning.totalDays; day++) {
    let load = 0
    for (const a of mine) {
      const p = planning.items[a.activityId]
      if (day >= p.start && day < p.end) load += a.allocationPercent
    }
    if (load > peak) peak = load
  }
  return peak
}