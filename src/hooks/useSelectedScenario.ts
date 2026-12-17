import { useContext } from 'react'
import { SelectedScenarioContext } from '../context/selected-scenario-context'

export function useSelectedScenario() {
  const ctx = useContext(SelectedScenarioContext)
  if (!ctx) throw new Error('useSelectedScenario doit être utilisé dans <SelectedScenarioProvider>')
  return ctx
}