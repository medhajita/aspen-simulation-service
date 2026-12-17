import { useScenario } from './useScenarios'
import { useSelectedScenario } from './useSelectedScenario'

/** Le scénario actuellement choisi par l'utilisateur */
export function useCurrentScenario() {
  const { selectedId } = useSelectedScenario()
  const query = useScenario(selectedId)
  return { selectedId, ...query }
}