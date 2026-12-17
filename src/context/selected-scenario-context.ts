import { createContext } from 'react'

export interface SelectedScenarioValue {
  selectedId: string | null
  select: (id: string) => void
  clear: () => void
}

export const SelectedScenarioContext = createContext<SelectedScenarioValue | null>(null)