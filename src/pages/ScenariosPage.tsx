
import { CalendarClock, CheckCircle2, Copy, ListChecks, Pencil, Plus, Trash2, Users, Wallet } from 'lucide-react'
import { Link } from 'react-router-dom'
import { useDeleteScenario } from '../hooks/useScenarioMutations'
import { useScenarios } from '../hooks/useScenarios'
import { useSelectedScenario } from '../hooks/useSelectedScenario'
import { useSimulation } from '../hooks/useSimulation'
import { isCustomId } from '../lib/customScenarios'
import { money } from '../lib/format'
import type { Difficulty } from '../types/project'

const difficultyStyle: Record<Difficulty, string> = {
  facile: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  moyen: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  difficile: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
}

export default function ScenariosPage() {
  const { data, isLoading, isError, refetch } = useScenarios()
  const { selectedId, select, clear: clearSelection } = useSelectedScenario()
  const { sim, clear: clearSimulation } = useSimulation()
  const remove = useDeleteScenario()

  const handleDelete = (id: string, title: string) => {
    if (!window.confirm(`Supprimer définitivement le scénario « ${title} » ?`)) return
    remove.mutate(id, {
      onSuccess: () => {
        if (selectedId === id) clearSelection()
        if (sim && sim.scenarioId === id) clearSimulation()
      },
    })
  }

  return (
    <div className="mx-auto max-w-6xl">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Scénarios</h1>
          <p className="mt-1 text-slate-500">
            Choisis un cas de projet à piloter, ou crée le tien. Chaque scénario a ses propres contraintes de budget, de
            délai et de ressources.
          </p>
        </div>
        <Link
          to="/scenarios/new"
          className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700"
        >
          <Plus size={16} /> Créer un scénario
        </Link>
      </div>

      {isLoading && (
        <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
          {[1, 2, 3].map((i) => (
            <div key={i} className="h-72 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
          ))}
        </div>
      )}

      {isError && (
        <div className="rounded-2xl bg-red-50 p-6 text-red-700 dark:bg-red-950 dark:text-red-300">
          <p className="font-medium">Impossible de charger les scénarios.</p>
          <button onClick={() => refetch()} className="mt-2 text-sm underline">
            Réessayer
          </button>
        </div>
      )}

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {data?.map((s) => {
          const isSelected = s.id === selectedId
          const custom = isCustomId(s.id)
          return (
            <article
              key={s.id}
              className={`flex flex-col rounded-2xl border bg-white p-6 shadow-sm transition-shadow hover:shadow-md dark:bg-slate-900 ${
                isSelected ? 'border-indigo-500 ring-2 ring-indigo-200 dark:ring-indigo-900' : 'border-slate-200 dark:border-slate-800'
              }`}
            >
              <div className="mb-3 flex items-start justify-between gap-2">
                <div className="flex flex-wrap gap-2">
                  <span className={`rounded-full px-3 py-1 text-xs font-semibold capitalize ${difficultyStyle[s.difficulty]}`}>
                    {s.difficulty}
                  </span>
                  {custom && (
                    <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                      Personnalisé
                    </span>
                  )}
                </div>
                {isSelected && (
                  <span className="flex items-center gap-1 text-xs font-medium text-indigo-600">
                    <CheckCircle2 size={14} /> Sélectionné
                  </span>
                )}
              </div>

              <h2 className="text-lg font-bold">{s.title}</h2>
              <p className="mt-2 flex-1 text-sm text-slate-500">{s.description}</p>

              <dl className="mt-5 grid grid-cols-2 gap-3 text-sm">
                <div className="flex items-center gap-2">
                  <Wallet size={16} className="text-indigo-500" />
                  <span>{money.format(s.totalBudget)}</span>
                </div>
                <div className="flex items-center gap-2">
                  <CalendarClock size={16} className="text-indigo-500" />
                  <span>{s.deadlineDays} jours</span>
                </div>
                <div className="flex items-center gap-2">
                  <ListChecks size={16} className="text-indigo-500" />
                  <span>{s.activities.length} activités</span>
                </div>
                <div className="flex items-center gap-2">
                  <Users size={16} className="text-indigo-500" />
                  <span>{s.resources.length} ressources</span>
                </div>
              </dl>

              <div className="mt-4 flex flex-wrap gap-2">
                {s.tags.map((tag) => (
                  <span key={tag} className="rounded-lg bg-slate-100 px-2 py-1 text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {tag}
                  </span>
                ))}
              </div>

              <button
                onClick={() => select(s.id)}
                disabled={isSelected}
                className="mt-6 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white transition-colors hover:bg-indigo-700 disabled:bg-slate-200 disabled:text-slate-500 dark:disabled:bg-slate-800"
              >
                {isSelected ? 'Scénario actif' : 'Choisir ce scénario'}
              </button>

              <div className="mt-3 flex gap-2">
                <Link
                  to={`/scenarios/${s.id}/edit`}
                  className="flex flex-1 items-center justify-center gap-2 rounded-xl border border-slate-300 px-3 py-2 text-sm text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
                >
                  {custom ? <Pencil size={14} /> : <Copy size={14} />}
                  {custom ? 'Modifier' : 'Dupliquer et modifier'}
                </Link>
                {custom && (
                  <button
                    onClick={() => handleDelete(s.id, s.title)}
                    className="rounded-xl border border-slate-300 px-3 py-2 text-slate-500 hover:border-red-300 hover:bg-red-50 hover:text-red-600 dark:border-slate-700 dark:hover:bg-red-950"
                    aria-label="Supprimer le scénario"
                  >
                    <Trash2 size={16} />
                  </button>
                )}
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}