
import { loadCustom, removeCustom, upsertCustom } from '../lib/customScenarios'
import { mockRisks, mockScenarios } from '../mocks/scenarios'
import type { Scenario } from '../types/project'
import type { Risk } from '../types/simulation'
import { api, delay, USE_MOCK } from './api'

const allMock = () => [...mockScenarios, ...loadCustom().map((c) => c.scenario)]

export const scenarioService = {
  async getAll(): Promise<Scenario[]> {
    if (USE_MOCK) {
      await delay()
      return allMock()
    }
    const { data } = await api.get<Scenario[]>('/scenarios')
    return data
  },

  async getById(id: string): Promise<Scenario> {
    if (USE_MOCK) {
      await delay()
      const found = allMock().find((s) => s.id === id)
      if (!found) throw new Error('Scénario introuvable')
      return found
    }
    const { data } = await api.get<Scenario>(`/scenarios/${id}`)
    return data
  },

  async getRisks(scenarioId: string): Promise<Risk[]> {
    if (USE_MOCK) {
      await delay()
      const custom = loadCustom().find((c) => c.scenario.id === scenarioId)
      return custom ? custom.risks : (mockRisks[scenarioId] ?? [])
    }
    const { data } = await api.get<Risk[]>(`/scenarios/${scenarioId}/risks`)
    return data
  },

  async create(scenario: Scenario, risks: Risk[]): Promise<Scenario> {
    if (USE_MOCK) {
      await delay(300)
      upsertCustom({ scenario, risks })
      return scenario
    }
    // Contrat à convenir avec le backend : POST /scenarios { scenario, risks } -> Scenario
    const { data } = await api.post<Scenario>('/scenarios', { scenario, risks })
    return data
  },

  async update(scenario: Scenario, risks: Risk[]): Promise<Scenario> {
    if (USE_MOCK) {
      await delay(300)
      upsertCustom({ scenario, risks })
      return scenario
    }
    // Contrat à convenir avec le backend : PUT /scenarios/{id} { scenario, risks } -> Scenario
    const { data } = await api.put<Scenario>(`/scenarios/${scenario.id}`, { scenario, risks })
    return data
  },

  async remove(id: string): Promise<void> {
    if (USE_MOCK) {
      await delay(200)
      removeCustom(id)
      return
    }
    await api.delete(`/scenarios/${id}`)
  },
}