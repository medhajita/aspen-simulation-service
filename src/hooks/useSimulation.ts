import { useContext } from 'react'
import { SimulationContext } from '../context/simulation-context'
import { useSelectedScenario } from './useSelectedScenario'

export function useSimulation() {
  const ctx = useContext(SimulationContext)
  if (!ctx) throw new Error('useSimulation doit être utilisé dans <SimulationProvider>')
  return ctx
}

/** La simulation en cours, seulement si elle correspond au scénario choisi */
export function useActiveSimulation() {
  const { sim } = useSimulation()
  const { selectedId } = useSelectedScenario()
  return sim && sim.scenarioId === selectedId ? sim : null
}