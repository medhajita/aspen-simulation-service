import type {
  Commande, Decision, SimulationResume, SimulationClasse, Etudiant, RapportImport, Job, Jour, Proposal, Scenario, Score, Simulation, Suggestion,
} from '../types/backend'
import { api } from './api'

const cle = () => crypto.randomUUID()

export const scenarioApi = {
  lister: async () => (await api.get<Scenario[]>('/scenarios')).data,
  importer: async (json: unknown) => (await api.post<Scenario>('/scenarios/import', json)).data,
  modifier: async (id: string, titre: string, contenu: unknown) =>
    (await api.put<Scenario>(`/scenarios/${id}`, { title: titre, content: contenu })).data,
  publier: async (id: string) => (await api.post<Scenario>(`/scenarios/${id}/publish`)).data,
  lire: async (id: string) => (await api.get<Scenario>(`/scenarios/${id}`)).data,
  validerDefauts: async (id: string) => (await api.put<Scenario>(`/scenarios/${id}`, { defaultsValidated: true })).data,
  projetsPms: async () => (await api.get<{ id: string; nom: string }[]>('/pms/projects')).data,
  importerPms: async (projectId: string) =>
    (await api.post<{ scenario: Scenario; rapport: RapportImport }>('/scenarios/import-pms', { projectId })).data,
  stats: async (id: string) => (await api.get<Record<string, number | null>>(`/projections/scenarios/${id}/stats`)).data,
  supprimer: async (id: string) => { await api.delete(`/scenarios/${id}`) },
  archiver: async (id: string) => (await api.post<Scenario>(`/scenarios/${id}/archive`)).data,
}

export const simulationApi = {
  lister: async () => (await api.get<SimulationResume[]>('/simulations')).data,
  demarrer: async (scenarioId: string) =>
    (await api.post<Simulation>('/simulations', { scenarioId }, { headers: { 'Idempotency-Key': cle() } })).data,
  lire: async (id: string) => (await api.get<Simulation>(`/simulations/${id}`)).data,
  avancer: async (id: string, version: number) =>
    (await api.post<Simulation>(`/simulations/${id}/advance`, null, {
      headers: { 'If-Match': `"${version}"`, 'Idempotency-Key': cle() },
    })).data,
  jour: async (id: string, n: number) => (await api.get<Jour>(`/simulations/${id}/days/${n}`)).data,
  score: async (id: string) => (await api.get<Score>(`/simulations/${id}/score`)).data,
  rejouer: async (id: string) =>
    (await api.post<{ identique: boolean; joursVerifies: number }>(`/simulations/${id}/replay`)).data,
}

export const decisionApi = {
  suggestions: async (id: string) => (await api.get<Suggestion[]>(`/simulations/${id}/suggestions`)).data,
  proposer: async (id: string, command: Commande) =>
    (await api.post<Proposal>(`/simulations/${id}/proposals`, { command })).data,
  confirmer: async (proposalId: string) =>
    (await api.post<Decision>(`/proposals/${proposalId}/confirm`, null, { headers: { 'Idempotency-Key': cle() } })).data,
  lister: async (id: string) => (await api.get<Decision[]>(`/simulations/${id}/decisions`)).data,
  annuler: async (decisionId: string) => { await api.delete(`/decisions/${decisionId}`) },
}

export const iaApi = {
  soumettre: async (simulationId: string, text: string) =>
    (await api.post<{ jobId: string }>('/ai/interpretations', { simulationId, text })).data.jobId,
  lire: async (jobId: string) => (await api.get<Job>(`/ai/interpretations/${jobId}`)).data,
}

export const classeApi = {
  classes: async () => (await api.get<string[]>('/class/classes')).data,
  creerClasse: async (nom: string) => (await api.post<string[]>('/class/classes', { nom })).data,
  renommerClasse: async (ancien: string, nom: string) =>
    (await api.put<string[]>(`/class/classes/${encodeURIComponent(ancien)}`, { nom })).data,
  supprimerClasse: async (nom: string) =>
    (await api.delete<string[]>(`/class/classes/${encodeURIComponent(nom)}`)).data,
  modifierEtudiant: async (id: string, m: { email?: string; classe?: string; motDePasse?: string }) =>
    (await api.put<Etudiant>(`/class/students/${id}`, m)).data,
  supprimerEtudiant: async (id: string) => { await api.delete(`/class/students/${id}`) },
  etudiants: async () => (await api.get<Etudiant[]>('/class/students')).data,
  creerEtudiant: async (e: { username: string; email: string; motDePasse: string; classe: string }) =>
    (await api.post<Etudiant>('/class/students', e)).data,
  simulations: async () => (await api.get<SimulationClasse[]>('/simulations/class')).data,
  vue: async () => (await api.get<Record<string, number | null>>('/projections/class-overview')).data,
}
