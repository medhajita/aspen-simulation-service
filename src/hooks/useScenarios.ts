import { useQuery } from '@tanstack/react-query'
import { scenarioService } from '../services/scenarioService'

export function useScenarios() {
  return useQuery({
    queryKey: ['scenarios'],
    queryFn: scenarioService.getAll,
  })
}

export function useScenario(id: string | null) {
  return useQuery({
    queryKey: ['scenario', id],
    queryFn: () => scenarioService.getById(id as string),
    enabled: !!id,
  })
}