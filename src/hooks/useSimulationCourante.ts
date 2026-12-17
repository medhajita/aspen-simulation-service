import { useCallback, useState } from 'react'
import { useAuth } from './useAuth'

/** Simulation en cours, mémorisée par utilisateur (la liste complète vient de GET /simulations). */
export function useSimulationCourante() {
  const { user } = useAuth()
  const cle = `aspen_simulation_${user?.name ?? ''}`
  const [id, setId] = useState<string | null>(() => localStorage.getItem(cle))
  const choisir = useCallback(
    (nouveau: string | null) => {
      if (nouveau) localStorage.setItem(cle, nouveau)
      else localStorage.removeItem(cle)
      setId(nouveau)
    },
    [cle],
  )
  return { id, choisir }
}
