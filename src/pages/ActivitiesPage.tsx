import { CalendarClock, GanttChartSquare, ListChecks, Table2, Wallet } from 'lucide-react'
import { useMemo, useState } from 'react'
import ScenarioGate from '../components/ScenarioGate'
import StatCard from '../components/StatCard'
import { money } from '../lib/format'
import { computePlanning, type Planning } from '../lib/planning'
import type { ActivityStatus, Scenario } from '../types/project'

const statusLabel: Record<ActivityStatus, string> = {
  a_faire: 'À faire',
  en_cours: 'En cours',
  terminee: 'Terminée',
  bloquee: 'Bloquée',
}

const statusStyle: Record<ActivityStatus, string> = {
  a_faire: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  en_cours: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300',
  terminee: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  bloquee: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
}

function Gantt({ scenario, planning }: { scenario: Scenario; planning: Planning }) {
  const horizon = Math.max(planning.totalDays, scenario.deadlineDays)
  const step = horizon > 60 ? 10 : 5
  const ticks: number[] = []
  for (let d = 0; d <= horizon; d += step) ticks.push(d)
  const pct = (day: number) => `${(day / horizon) * 100}%`

  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="overflow-x-auto">
        <div className="min-w-[720px]">
          <div className="flex">
            <div className="w-56 shrink-0" />
            <div className="relative h-6 flex-1">
              {ticks.map((t) => (
                <span
                  key={t}
                  className="absolute -translate-x-1/2 text-xs text-slate-400"
                  style={{ left: pct(t) }}
                >
                  J{t}
                </span>
              ))}
            </div>
          </div>

          {scenario.activities.map((a) => {
            const p = planning.items[a.id]
            return (
              <div key={a.id} className="flex items-center border-t border-slate-100 dark:border-slate-800">
                <div className="w-56 shrink-0 truncate pr-3 text-sm" title={a.name}>
                  {a.name}
                </div>
                <div className="relative h-10 flex-1">
                  {ticks.map((t) => (
                    <div
                      key={t}
                      className="absolute top-0 bottom-0 border-l border-slate-100 dark:border-slate-800"
                      style={{ left: pct(t) }}
                    />
                  ))}
                  <div
                    className="absolute top-0 bottom-0 border-l-2 border-dashed border-red-400"
                    style={{ left: pct(scenario.deadlineDays) }}
                  />
                  <div
                    className={`absolute top-2 flex h-6 items-center overflow-hidden rounded-md px-2 text-xs font-medium text-white ${
                      p.critical ? 'bg-red-500' : 'bg-indigo-500'
                    }`}
                    style={{ left: pct(p.start), width: pct(p.end - p.start) }}
                    title={`${a.name} : jour ${p.start} à ${p.end}`}
                  >
                    {a.durationDays} j
                  </div>
                </div>
              </div>
            )
          })}
        </div>
      </div>

      <div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-500">
        <span className="flex items-center gap-2">
          <span className="h-3 w-6 rounded bg-red-500" /> Chemin critique
        </span>
        <span className="flex items-center gap-2">
          <span className="h-3 w-6 rounded bg-indigo-500" /> Activité avec marge
        </span>
        <span className="flex items-center gap-2">
          <span className="h-3 w-0 border-l-2 border-dashed border-red-400" /> Délai cible ({scenario.deadlineDays} j)
        </span>
      </div>
    </div>
  )
}

function ActivityTable({ scenario, planning }: { scenario: Scenario; planning: Planning }) {
  const nameOf = (id: string) => scenario.activities.find((a) => a.id === id)?.name ?? id
  const resourceName = (id: string) => scenario.resources.find((r) => r.id === id)?.name ?? id

  return (
    <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <table className="w-full min-w-[900px] text-left text-sm">
        <thead className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-800">
          <tr>
            <th className="px-4 py-3">Activité</th>
            <th className="px-4 py-3">Durée</th>
            <th className="px-4 py-3">Début → Fin</th>
            <th className="px-4 py-3">Dépend de</th>
            <th className="px-4 py-3">Ressources</th>
            <th className="px-4 py-3 text-right">Coût prévu</th>
            <th className="px-4 py-3">Marge</th>
            <th className="px-4 py-3">Statut</th>
          </tr>
        </thead>
        <tbody>
          {scenario.activities.map((a) => {
            const p = planning.items[a.id]
            return (
              <tr key={a.id} className="border-b border-slate-100 last:border-0 dark:border-slate-800">
                <td className="px-4 py-3 font-medium">{a.name}</td>
                <td className="px-4 py-3">{a.durationDays} j</td>
                <td className="px-4 py-3">
                  J{p.start} → J{p.end}
                </td>
                <td className="px-4 py-3 text-slate-500">
                  {a.dependencies.length === 0
                    ? '—'
                    : a.dependencies.map((d) => `${nameOf(d.activityId)} (${d.type})`).join(', ')}
                </td>
                <td className="px-4 py-3 text-slate-500">
                  {a.requiredResourceIds.map(resourceName).join(', ') || '—'}
                </td>
                <td className="px-4 py-3 text-right">{money.format(a.plannedCost)}</td>
                <td className="px-4 py-3">
                  {p.critical ? (
                    <span className="rounded-full bg-red-100 px-2.5 py-1 text-xs font-semibold text-red-700 dark:bg-red-950 dark:text-red-300">
                      Critique
                    </span>
                  ) : (
                    `${p.slack} j`
                  )}
                </td>
                <td className="px-4 py-3">
                  <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${statusStyle[a.status]}`}>
                    {statusLabel[a.status]}
                  </span>
                </td>
              </tr>
            )
          })}
        </tbody>
      </table>
    </div>
  )
}

function Content({ scenario }: { scenario: Scenario }) {
  const [view, setView] = useState<'gantt' | 'table'>('gantt')
  const planning = useMemo(() => computePlanning(scenario.activities), [scenario.activities])
  const margin = scenario.deadlineDays - planning.totalDays
  const plannedCost = scenario.activities.reduce((sum, a) => sum + a.plannedCost, 0)
  const criticalCount = Object.values(planning.items).filter((p) => p.critical).length

  const tabClass = (active: boolean) =>
    `flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-medium transition-colors ${
      active
        ? 'bg-indigo-600 text-white'
        : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
    }`

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Activités" value={String(scenario.activities.length)} hint={`${criticalCount} sur le chemin critique`} icon={ListChecks} />
        <StatCard label="Durée du planning" value={`${planning.totalDays} jours`} hint={`Délai cible : ${scenario.deadlineDays} jours`} icon={CalendarClock} />
        <StatCard
          label="Marge sur le délai"
          value={`${margin >= 0 ? '+' : ''}${margin} jours`}
          hint={margin >= 0 ? 'Le planning tient dans le délai' : 'Le planning dépasse le délai'}
          icon={GanttChartSquare}
          tone={margin < 0 ? 'bad' : margin <= 5 ? 'warn' : 'good'}
        />
        <StatCard label="Coût prévu" value={money.format(plannedCost)} hint={`Budget : ${money.format(scenario.totalBudget)}`} icon={Wallet} />
      </div>

      <div className="flex gap-2">
        <button onClick={() => setView('gantt')} className={tabClass(view === 'gantt')}>
          <GanttChartSquare size={16} /> Diagramme de Gantt
        </button>
        <button onClick={() => setView('table')} className={tabClass(view === 'table')}>
          <Table2 size={16} /> Tableau
        </button>
      </div>

      {view === 'gantt' ? (
        <Gantt scenario={scenario} planning={planning} />
      ) : (
        <ActivityTable scenario={scenario} planning={planning} />
      )}
    </div>
  )
}

export default function ActivitiesPage() {
  return (
    <ScenarioGate title="Activités" description="Tâches, durées, dépendances et chemin critique du projet.">
      {(scenario) => <Content scenario={scenario} />}
    </ScenarioGate>
  )
}