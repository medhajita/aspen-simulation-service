import { useQuery } from '@tanstack/react-query'
import { scenarioApi, simulationApi } from '../services/backend'
import type { ContenuScenario, Jour } from '../types/backend'
import { useSimulationCourante } from './useSimulationCourante'

/** Simulation en cours, contenu de son scénario et historique des jours. */
export function useContexte() {
  const { id, choisir } = useSimulationCourante()
  const sim = useQuery({ queryKey: ['simulation', id], queryFn: () => simulationApi.lire(id!), enabled: !!id })
  const scenarios = useQuery({ queryKey: ['scenarios'], queryFn: scenarioApi.lister, enabled: !!id })
  const jourCourant = sim.data?.currentDay
  const jours = useQuery({
    queryKey: ['jours', id, jourCourant],
    enabled: !!id && jourCourant !== undefined,
    queryFn: async (): Promise<Jour[]> => {
      const reponses = await Promise.allSettled(
        Array.from({ length: jourCourant! + 1 }, (_, n) => simulationApi.jour(id!, n)),
      )
      return reponses.flatMap((r) => (r.status === 'fulfilled' ? [r.value] : []))
    },
  })
  const scenario = scenarios.data?.find((s) => s.latestVersion?.id === sim.data?.scenarioVersionId)
  const contenu: ContenuScenario | undefined = scenario?.latestVersion?.content
  return { id, choisir, sim: sim.data, contenu, jours: jours.data ?? [], chargement: sim.isLoading || scenarios.isLoading }
}
