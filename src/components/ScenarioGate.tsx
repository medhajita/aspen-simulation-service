
import { FolderKanban, Pencil } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useCurrentScenario } from '../hooks/useCurrentScenario'
import { isCustomId } from '../lib/customScenarios'
import type { Scenario } from '../types/project'

interface Props {
  title: string
  description: string
  children: (scenario: Scenario) => ReactNode
}

export default function ScenarioGate({ title, description, children }: Props) {
  const { selectedId, data, isLoading, isError } = useCurrentScenario()

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">{title}</h1>
          <p className="mt-1 text-slate-500">{description}</p>
        </div>
        {data && (
          <div className="flex flex-wrap items-center gap-2">
            <span className="rounded-full bg-indigo-100 px-4 py-1.5 text-sm font-medium text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
              {data.title}
            </span>
            <Link
              to={`/scenarios/${data.id}/edit`}
              className="flex items-center gap-1.5 rounded-full border border-slate-300 px-3 py-1.5 text-sm text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <Pencil size={14} /> {isCustomId(data.id) ? 'Modifier' : 'Personnaliser'}
            </Link>
          </div>
        )}
      </div>

      {!selectedId && (
        <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 p-12 text-center dark:border-slate-700">
          <FolderKanban size={32} className="text-slate-400" />
          <p className="mt-3 font-medium">Aucun scénario sélectionné</p>
          <p className="text-sm text-slate-500">Choisis un scénario pour voir ses données.</p>
          <Link
            to="/scenarios"
            className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
          >
            Choisir un scénario
          </Link>
        </div>
      )}

      {selectedId && isLoading && <div className="h-64 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />}

      {selectedId && isError && (
        <div className="rounded-2xl bg-red-50 p-6 text-red-700 dark:bg-red-950 dark:text-red-300">
          Impossible de charger ce scénario. Retourne sur la page Scénarios et choisis-en un autre.
        </div>
      )}

      {data && children(data)}
    </div>
  )
}