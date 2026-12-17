import type {
  Commande, Decision, Job, Jour, Proposal, Scenario, Score, Simulation, Suggestion,
} from '../types/backend'
import { api } from './api'

const cle = () => crypto.randomUUID()

export const scenarioApi = {
  lister: async () => (await api.get<Scenario[]>('/scenarios')).data,
  importer: async (json: unknown) => (await api.post<Scenario>('/scenarios/import', json)).data,
  publier: async (id: string) => (await api.post<Scenario>(`/scenarios/${id}/publish`)).data,
  archiver: async (id: string) => (await api.post<Scenario>(`/scenarios/${id}/archive`)).data,
}

export const simulationApi = {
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
