import { useCallback, useState } from 'react'

const CLE = 'aspen_simulation'

/** Identifiant de la simulation en cours, gardé dans le navigateur. */
export function useSimulationCourante() {
  const [id, setId] = useState<string | null>(() => localStorage.getItem(CLE))
  const choisir = useCallback((nouveau: string | null) => {
    if (nouveau) localStorage.setItem(CLE, nouveau)
    else localStorage.removeItem(CLE)
    setId(nouveau)
  }, [])
  return { id, choisir }
}
