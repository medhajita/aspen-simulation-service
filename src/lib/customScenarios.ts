import type { Scenario } from '../types/project'
import type { Risk } from '../types/simulation'

// Mode démonstration : les scénarios créés par l'utilisateur sont gardés dans le navigateur.
const KEY = 'aspen_custom_scenarios'

export interface StoredScenario {
  scenario: Scenario
  risks: Risk[]
}

export const isCustomId = (id: string) => id.startsWith('custom-')

/** Identifiant unique pour une ligne créée dans l'éditeur (activité, ressource, risque...) */
export function newId(prefix: string): string {
  return `${prefix}-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`
}

export const newScenarioId = () => newId('custom')

export function loadCustom(): StoredScenario[] {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? (JSON.parse(raw) as StoredScenario[]) : []
  } catch {
    return []
  }
}

function persist(list: StoredScenario[]) {
  try {
    localStorage.setItem(KEY, JSON.stringify(list))
  } catch {
    // stockage plein ou indisponible : on ignore
  }
}

export function upsertCustom(item: StoredScenario) {
  const list = loadCustom()
  const index = list.findIndex((x) => x.scenario.id === item.scenario.id)
  if (index >= 0) list[index] = item
  else list.push(item)
  persist(list)
}

export function removeCustom(id: string) {
  persist(loadCustom().filter((x) => x.scenario.id !== id))
}