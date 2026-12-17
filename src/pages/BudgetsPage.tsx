import { PiggyBank, Receipt, TrendingUp, Wallet } from 'lucide-react'
import { Bar, BarChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import ScenarioGate from '../components/ScenarioGate'
import StatCard from '../components/StatCard'
import { money } from '../lib/format'
import type { Scenario } from '../types/project'

function Content({ scenario }: { scenario: Scenario }) {
  const planned = scenario.activities.reduce((sum, a) => sum + a.plannedCost, 0)
  const actual = scenario.activities.reduce((sum, a) => sum + a.actualCost, 0)
  const reserve = scenario.totalBudget - planned
  const usedPercent = Math.round((planned / scenario.totalBudget) * 100)

  const data = scenario.activities.map((a) => ({
    name: a.name,
    prevu: a.plannedCost,
    reel: a.actualCost,
  }))

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Budget total" value={money.format(scenario.totalBudget)} icon={Wallet} />
        <StatCard label="Coûts prévus" value={money.format(planned)} hint={`${usedPercent} % du budget`} icon={Receipt} />
        <StatCard
          label="Réserve disponible"
          value={money.format(reserve)}
          hint="Pour absorber les imprévus"
          icon={PiggyBank}
          tone={reserve < 0 ? 'bad' : reserve < scenario.totalBudget * 0.1 ? 'warn' : 'good'}
        />
        <StatCard label="Dépensé (réel)" value={money.format(actual)} hint="Évolue pendant la simulation" icon={TrendingUp} />
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-2 flex justify-between text-sm">
          <span className="font-medium">Budget engagé</span>
          <span className="text-slate-500">
            {money.format(planned)} / {money.format(scenario.totalBudget)}
          </span>
        </div>
        <div className="h-3 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
          <div
            className={`h-full rounded-full ${usedPercent > 100 ? 'bg-red-500' : usedPercent > 90 ? 'bg-amber-500' : 'bg-indigo-500'}`}
            style={{ width: `${Math.min(usedPercent, 100)}%` }}
          />
        </div>
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-4 font-bold">Coût prévu et coût réel par activité</h2>
        <div className="text-slate-500" style={{ height: scenario.activities.length * 48 + 70 }}>
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={data} layout="vertical" margin={{ left: 10, right: 20 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="currentColor" strokeOpacity={0.15} />
              <XAxis
                type="number"
                tick={{ fill: 'currentColor', fontSize: 12 }}
                tickFormatter={(v) => `${Number(v) / 1000} k€`}
              />
              <YAxis
                type="category"
                dataKey="name"
                width={180}
                tick={{ fill: 'currentColor', fontSize: 12 }}
              />
              <Tooltip formatter={(value) => money.format(Number(value))} />
              <Legend />
              <Bar dataKey="prevu" name="Prévu" fill="#6366f1" radius={[0, 6, 6, 0]} />
              <Bar dataKey="reel" name="Réel" fill="#10b981" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
        <p className="mt-2 text-xs text-slate-500">
          Les coûts réels sont à zéro tant que la simulation n'a pas démarré.
        </p>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full min-w-[600px] text-left text-sm">
          <thead className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-800">
            <tr>
              <th className="px-4 py-3">Activité</th>
              <th className="px-4 py-3 text-right">Prévu</th>
              <th className="px-4 py-3 text-right">Réel</th>
              <th className="px-4 py-3 text-right">Écart</th>
            </tr>
          </thead>
          <tbody>
            {scenario.activities.map((a) => {
              const variance = a.plannedCost - a.actualCost
              return (
                <tr key={a.id} className="border-b border-slate-100 dark:border-slate-800">
                  <td className="px-4 py-3 font-medium">{a.name}</td>
                  <td className="px-4 py-3 text-right">{money.format(a.plannedCost)}</td>
                  <td className="px-4 py-3 text-right">{money.format(a.actualCost)}</td>
                  <td className={`px-4 py-3 text-right ${variance < 0 ? 'font-semibold text-red-600' : ''}`}>
                    {money.format(variance)}
                  </td>
                </tr>
              )
            })}
            <tr className="bg-slate-50 font-bold dark:bg-slate-800/50">
              <td className="px-4 py-3">Total</td>
              <td className="px-4 py-3 text-right">{money.format(planned)}</td>
              <td className="px-4 py-3 text-right">{money.format(actual)}</td>
              <td className="px-4 py-3 text-right">{money.format(planned - actual)}</td>
            </tr>
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default function BudgetsPage() {
  return (
    <ScenarioGate title="Budgets" description="Coûts prévus, dépenses réelles et écart budgétaire.">
      {(scenario) => <Content scenario={scenario} />}
    </ScenarioGate>
  )
}