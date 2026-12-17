// ─── Types de base d'un projet ASPEN ───

export type Difficulty = 'facile' | 'moyen' | 'difficile'

export type ActivityStatus =
  | 'a_faire'
  | 'en_cours'
  | 'terminee'
  | 'bloquee'

export type ResourceType = 'humaine' | 'materielle'

/** Une dépendance : l'activité ne peut commencer que quand "activityId" est finie (Fin-Début) */
export interface Dependency {
  activityId: string
  type: 'FS' | 'SS' // Finish-to-Start ou Start-to-Start (comme dans le plan)
  lagDays?: number
}

export interface Activity {
  id: string
  name: string
  description?: string
  durationDays: number // durée prévue
  progress: number // 0 à 100
  status: ActivityStatus
  dependencies: Dependency[]
  plannedCost: number // coût prévu (€)
  actualCost: number // coût réel (€)
  requiredResourceIds: string[]
  startDay?: number // jour de début (relatif au début de la simulation)
  endDay?: number
}

export interface Resource {
  id: string
  name: string
  type: ResourceType
  role?: string // ex : "Développeur", "Serveur"
  dailyCost: number // coût par jour (€)
  capacityPercent: number // 100 = pleine capacité
  skillLevel: number // 1 à 5, influence la vitesse et la qualité
  available: boolean
}

export interface Assignment {
  id: string
  resourceId: string
  activityId: string
  allocationPercent: number // part du temps de la ressource sur cette activité
}

export interface Scenario {
  id: string
  title: string
  description: string
  difficulty: Difficulty
  totalBudget: number // budget total (€)
  deadlineDays: number // délai total prévu (jours)
  tags: string[] // ex : ["Informatique", "Construction"]
  activities: Activity[]
  resources: Resource[]
  assignments: Assignment[]
}