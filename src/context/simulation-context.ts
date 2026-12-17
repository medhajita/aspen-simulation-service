import { createContext } from 'react'
import type { SimState } from '../lib/engine'
import type { Scenario } from '../types/project'
import type { Decision, Risk, SimulationSpeed } from '../types/simulation'

export interface SimulationContextValue {
  sim: SimState | null
  init: (scenario: Scenario, risks: Risk[], seed?: number) => void
  start: () => void
  pause: () => void
  setSpeed: (speed: SimulationSpeed) => void
  decide: (decision: Decision) => void
  clear: () => void
}

export const SimulationContext = createContext<SimulationContextValue | null>(null)