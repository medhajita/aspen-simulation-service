import { AlertTriangle, Users, Wallet, Wrench, User } from 'lucide-react'
import { useMemo } from 'react'
import ScenarioGate from '../components/ScenarioGate'
import StatCard from '../components/StatCard'
import { money } from '../lib/format'
import { computePlanning, resourcePeakLoad } from '../lib/planning'
import type { Scenario } from '../types/project'

function Content({ scenario }: { scenario: Scenario }) {
  const planning = useMemo(() => computePlanning(scenario.activities), [scenario.activities])

  const rows = scenario.resources.map((r) => {
    const mine = scenario.assignments.filter((a) => a.resourceId === r.id)
    const peak = resourcePeakLoad(r.id, scenario.assignments, planning)
    const cost = mine.reduce((sum, a) => {
      const p = planning.items[a.activityId]
      return sum + (p ? r.dailyCost * (p.end - p.start) * (a.allocationPercent / 100) : 0)
    }, 0)
    return { resource: r, assignments: mine, peak, cost }
  })

  const overloaded = rows.filter((row) => row.peak > 100).length
  const humans = scenario.resources.filter((r) => r.type === 'humaine').length
  const totalCost = rows.reduce((sum, row) => sum + row.cost, 0)
  const activityName = (id: string) => scenario.activities.find((a) => a.id === id)?.name ?? id

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Ressources" value={String(scenario.resources.length)} hint={`${humans} humaines, ${scenario.resources.length - humans} matérielles`} icon={Users} />
        <StatCard label="Coût estimé des ressources" value={money.format(totalCost)} hint="Coût journalier × durée × affectation" icon={Wallet} />
        <StatCard
          label="Goulots détectés"
          value={String(overloaded)}
          hint={overloaded === 0 ? 'Aucune surcharge sur le planning' : 'Ressources au-delà de 100 %'}
          icon={AlertTriangle}
          tone={overloaded === 0 ? 'good' : 'bad'}
        />
      </div>

      <div className="grid gap-6 md:grid-cols-2 xl:grid-cols-3">
        {rows.map(({ resource: r, assignments, peak, cost }) => {
          const over = peak > 100
          return (
            <article
              key={r.id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900"
            >
              <div className="flex items-start gap-3">
                <div className="rounded-xl bg-indigo-100 p-2.5 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300">
                  {r.type === 'humaine' ? <User size={20} /> : <Wrench size={20} />}
                </div>
                <div className="min-w-0">
                  <h2 className="truncate font-bold">{r.name}</h2>
                  <p className="text-sm text-slate-500">{r.role}</p>
                </div>
              </div>

              <div className="mt-4 flex items-center justify-between text-sm">
                <span className="text-slate-500">Compétence</span>
                <span className="flex gap-1">
                  {Array.from({ length: 5 }, (_, i) => (
                    <span
                      key={i}
                      className={`h-2.5 w-2.5 rounded-full ${
                        i < r.skillLevel ? 'bg-indigo-500' : 'bg-slate-200 dark:bg-slate-700'
                      }`}
                    />
                  ))}
                </span>
              </div>
              <div className="mt-2 flex items-center justify-between text-sm">
                <span className="text-slate-500">Coût journalier</span>
                <span className="font-medium">{money.format(r.dailyCost)}</span>
              </div>
              <div className="mt-2 flex items-center justify-between text-sm">
                <span className="text-slate-500">Coût estimé</span>
                <span className="font-medium">{money.format(cost)}</span>
              </div>

              <div className="mt-4">
                <div className="mb-1 flex justify-between text-xs">
                  <span className="text-slate-500">Charge maximale</span>
                  <span className={over ? 'font-semibold text-red-600' : 'font-medium'}>{peak} %</span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className={`h-full rounded-full ${over ? 'bg-red-500' : peak >= 80 ? 'bg-amber-500' : 'bg-emerald-500'}`}
                    style={{ width: `${Math.min(peak, 100)}%` }}
                  />
                </div>
              </div>

              <div className="mt-4 border-t border-slate-100 pt-3 dark:border-slate-800">
                <p className="mb-2 text-xs font-semibold uppercase text-slate-500">Affectations</p>
                {assignments.length === 0 ? (
                  <p className="text-sm text-slate-500">Aucune affectation</p>
                ) : (
                  <ul className="space-y-1 text-sm">
                    {assignments.map((a) => (
                      <li key={a.id} className="flex justify-between gap-2">
                        <span className="truncate">{activityName(a.activityId)}</span>
                        <span className="shrink-0 text-slate-500">{a.allocationPercent} %</span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </article>
          )
        })}
      </div>
    </div>
  )
}

export default function ResourcesPage() {
  return (
    <ScenarioGate title="Ressources" description="Équipe, équipements, affectations et détection des goulots.">
      {(scenario) => <Content scenario={scenario} />}
    </ScenarioGate>
  )
}