
import { useEffect, useMemo, useReducer, type ReactNode } from 'react'
import { applyDecision, createInitialState, tick, validateDecision, type SimState } from '../lib/engine'
import type { Scenario } from '../types/project'
import type { Decision, Risk, SimulationSpeed } from '../types/simulation'
import { SimulationContext, type SimulationContextValue } from './simulation-context'

type Action =
  | { type: 'init'; scenario: Scenario; risks: Risk[]; seed?: number }
  | { type: 'start' }
  | { type: 'pause' }
  | { type: 'speed'; speed: SimulationSpeed }
  | { type: 'tick' }
  | { type: 'decide'; decision: Decision }
  | { type: 'clear' }

function reducer(state: SimState | null, action: Action): SimState | null {
  switch (action.type) {
    case 'init':
      return createInitialState(action.scenario, action.risks, action.seed)
    case 'clear':
      return null
    case 'start':
      if (!state || state.status === 'terminee') return state
      return { ...state, status: 'en_cours' }
    case 'pause':
      if (!state || state.status !== 'en_cours') return state
      return { ...state, status: 'en_pause' }
    case 'speed':
      return state ? { ...state, speed: action.speed } : state
    case 'tick':
      return state && state.status === 'en_cours' ? tick(state) : state
    case 'decide':
      if (!state || validateDecision(state, action.decision) !== null) return state
      return applyDecision(state, action.decision)
  }
}

export function SimulationProvider({ children }: { children: ReactNode }) {
  const [sim, dispatch] = useReducer(reducer, null)

  const status = sim?.status
  const speed = sim?.speed

  // L'horloge accélérée : 1 jour de projet = 1 seconde à la vitesse x1
  useEffect(() => {
    if (status !== 'en_cours' || !speed) return
    const id = window.setInterval(() => dispatch({ type: 'tick' }), 1000 / speed)
    return () => window.clearInterval(id)
  }, [status, speed])

  const value = useMemo<SimulationContextValue>(
    () => ({
      sim,
      init: (scenario, risks, seed) => dispatch({ type: 'init', scenario, risks, seed }),
      start: () => dispatch({ type: 'start' }),
      pause: () => dispatch({ type: 'pause' }),
      setSpeed: (s) => dispatch({ type: 'speed', speed: s }),
      decide: (decision) => dispatch({ type: 'decide', decision }),
      clear: () => dispatch({ type: 'clear' }),
    }),
    [sim],
  )

  return <SimulationContext.Provider value={value}>{children}</SimulationContext.Provider>
}