import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useContexte } from '../hooks/useContexte'

type Ctx = ReturnType<typeof useContexte>

/** Page de l'étudiant qui a besoin d'une simulation en cours. */
export default function Contexte({ titre, children }: { titre: string; children: (c: Ctx & { sim: NonNullable<Ctx['sim']> }) => ReactNode }) {
  const c = useContexte()
  if (!c.id) {
    return (
      <div className="mx-auto max-w-5xl">
        <h1 className="text-3xl font-bold">{titre}</h1>
        <p className="mt-3 text-slate-500">
          Aucune simulation en cours.{' '}
          <Link to="/etudiant/projets" className="font-medium text-indigo-600 hover:underline">Choisis un projet pour commencer.</Link>
        </p>
      </div>
    )
  }
  if (!c.sim) return <div className="h-40 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <h1 className="text-3xl font-bold">{titre}</h1>
      {children({ ...c, sim: c.sim })}
    </div>
  )
}
