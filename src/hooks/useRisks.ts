import { useQuery } from '@tanstack/react-query'
import { scenarioService } from '../services/scenarioService'

export function useRisks(scenarioId: string | null) {
  return useQuery({
    queryKey: ['risks', scenarioId],
    queryFn: () => scenarioService.getRisks(scenarioId as string),
    enabled: !!scenarioId,
  })
}