// Formes renvoyées par le backend ASPEN (/api/v1).

export interface EtatTache { id: string; resteDemiJours: number; pasAvantJour: number; jourFin: number }
export interface EtatPersonne { id: string; tacheId: string | null; fatigue: number; absentJusquAuJour: number }
export interface Evenement { type: string; cible: string | null; valeur: number }
export interface Score { delai: number; budget: number; qualite: number; satisfaction: number; total: number }

export interface EtatSimulation {
  jour: number
  echeance: number
  cout: number
  qualite: number
  satisfaction: number
  taches: EtatTache[]
  personnes: EtatPersonne[]
  renforts: { tacheId: string; dernierJour: number }[]
  evenements: Evenement[]
  termine: boolean
  score: Score | null
}

export interface Simulation {
  id: string
  scenarioVersionId: string
  studentId: string
  engineVersion: string
  status: string
  currentDay: number
  stateVersion: number
  state: EtatSimulation
}

export interface ContenuScenario {
  metadonnees: { titre: string; objectif: string; budget: number }
  calendrier: { duree: number; [autre: string]: unknown }
  taches: { id: string; nom: string; effort: number; roleRequis: string; dependances: string[] }[]
  personnes: { id: string; nom: string; role: string; coutParJour: number }[]
  affectationsInitiales?: { personneId: string; tacheId: string }[]
  aleas?: { id: string; type: string; probabilite: number; valeur: number }[]
  modelesDecision?: { type: string; cout: number; baisseQualite: number; baisseSatisfaction: number }[]
  notation?: { delai: number; budget: number; qualite: number; satisfaction: number }
}

export interface RapportImport { rejets: string[]; hypotheses: string[]; defauts: string[] }

export interface Scenario {
  id: string
  title: string
  status: 'BROUILLON' | 'PUBLIE' | 'ARCHIVE'
  source: string
  latestVersion: { id: string; versionNumber: number; defaultsValidated?: boolean; publishedAt?: string | null; content: ContenuScenario } | null
}

export type Commande = { type: string; [champ: string]: unknown }

export interface Suggestion { command: Commande; cout: number; baisseQualite: number; baisseSatisfaction: number }

export interface Proposal {
  id: string
  simulationId: string
  source: 'SUGGESTED' | 'FREE_TEXT'
  originalText: string | null
  command: Commande
  expectedStateVersion: number
  status: string
  expiresAt: string
}

export interface Decision {
  id: string
  proposalId: string
  command: Commande
  applyOnDay: number
  status: 'PENDING' | 'APPLIED' | 'CANCELLED'
}

export interface Job {
  id: string
  status: string
  result: { proposal?: Proposal; error?: { code?: number; message?: string } } | null
}

export interface Jour { dayNumber: number; state: EtatSimulation }

export interface SimulationResume {
  id: string
  scenarioId: string
  scenarioTitle: string
  status: 'IN_PROGRESS' | 'FINISHED'
  currentDay: number
  createdAt: string
}

export interface SimulationClasse {
  id: string
  scenarioId: string
  studentId: string
  scenarioTitle: string
  status: 'IN_PROGRESS' | 'FINISHED'
  currentDay: number
  score: { delai: number; budget: number; qualite: number; satisfaction: number; total: number } | null
  createdAt: string
}

export interface Etudiant {
  id: string
  nom: string
  email: string | null
  classe: string | null
}
