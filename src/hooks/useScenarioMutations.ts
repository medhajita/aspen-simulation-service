import { useMutation, useQueryClient } from '@tanstack/react-query'
import { scenarioService } from '../services/scenarioService'
import type { Scenario } from '../types/project'
import type { Risk } from '../types/simulation'

export function useSaveScenario() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ scenario, risks, isNew }: { scenario: Scenario; risks: Risk[]; isNew: boolean }) =>
      isNew ? scenarioService.create(scenario, risks) : scenarioService.update(scenario, risks),
    onSuccess: async (_data, vars) => {
      await queryClient.invalidateQueries({ queryKey: ['scenarios'] })
      await queryClient.invalidateQueries({ queryKey: ['scenario', vars.scenario.id] })
      await queryClient.invalidateQueries({ queryKey: ['risks', vars.scenario.id] })
    },
  })
}

export function useDeleteScenario() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => scenarioService.remove(id),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ['scenarios'] }),
  })
}