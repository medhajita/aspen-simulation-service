import { useState, type ReactNode } from 'react'
import { SelectedScenarioContext } from './selected-scenario-context'

const KEY = 'aspen_scenario'

export function SelectedScenarioProvider({ children }: { children: ReactNode }) {
  const [selectedId, setSelectedId] = useState<string | null>(() => localStorage.getItem(KEY))

  const select = (id: string) => {
    localStorage.setItem(KEY, id)
    setSelectedId(id)
  }

  const clear = () => {
    localStorage.removeItem(KEY)
    setSelectedId(null)
  }

  return (
    <SelectedScenarioContext.Provider value={{ selectedId, select, clear }}>
      {children}
    </SelectedScenarioContext.Provider>
  )
}