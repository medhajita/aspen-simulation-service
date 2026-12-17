import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useContexte } from '../hooks/useContexte'

type Ctx = ReturnType<typeof useContexte>

/** Affiche un message si aucune simulation n'est en cours, sinon la page avec son contexte. */
export default function Contexte({ titre, children }: { titre: string; children: (c: Ctx & { sim: NonNullable<Ctx['sim']> }) => ReactNode }) {
  const c = useContexte()
  if (!c.id) {
    return (
      <p className="text-slate-500">
        Aucune simulation. <Link to="/scenarios" className="font-medium text-indigo-600 hover:underline">Démarre-en une depuis les scénarios.</Link>
      </p>
    )
  }
  if (!c.sim) return <div className="h-40 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <h1 className="text-3xl font-bold">{titre}</h1>
      {children({ ...c, sim: c.sim })}
    </div>
  )
}

export const carte = 'rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900'
