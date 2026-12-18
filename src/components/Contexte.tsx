import { useQuery } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useContexte } from '../hooks/useContexte'
import { simulationApi } from '../services/backend'
import { champ } from './ui'

type Ctx = ReturnType<typeof useContexte>

/** Page de l'étudiant qui a besoin d'une simulation en cours. */
export default function Contexte({ titre, children }: { titre: string; children: (c: Ctx & { sim: NonNullable<Ctx['sim']> }) => ReactNode }) {
  const c = useContexte()
  const mes = useQuery({ queryKey: ['mes-simulations'], queryFn: simulationApi.lister })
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
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-3xl font-bold">{titre}</h1>
        {(mes.data?.length ?? 0) > 1 && (
          <label className="flex items-center gap-2 text-sm text-slate-500">
            Projet
            <select className={champ} value={c.id ?? ''} onChange={(e) => c.choisir(e.target.value)}>
              {mes.data!.map((s) => (
                <option key={s.id} value={s.id}>
                  {s.scenarioTitle} · {s.status === 'FINISHED' ? 'terminée' : `jour ${s.currentDay}`} · {new Date(s.createdAt).toLocaleDateString('fr-FR')}
                </option>
              ))}
            </select>
          </label>
        )}
      </div>
      {children({ ...c, sim: c.sim })}
    </div>
  )
}
