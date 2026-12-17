import { Flame, Gauge, ShieldAlert } from 'lucide-react'
import ScenarioGate from '../components/ScenarioGate'
import StatCard from '../components/StatCard'
import { useRisks } from '../hooks/useRisks'
import { criticalityLevel, levelBadge, levelCell, levelLabel } from '../lib/format'
import type { Scenario } from '../types/project'
import type { RiskCategory } from '../types/simulation'

const categoryLabel: Record<RiskCategory, string> = {
  technique: 'Technique',
  budget: 'Budget',
  ressource: 'Ressource',
  planning: 'Planning',
  qualite: 'Qualité',
}

const axis = ['Très faible', 'Faible', 'Moyenne', 'Élevée', 'Très élevée']

function Content({ scenario }: { scenario: Scenario }) {
  const { data: risks, isLoading, isError } = useRisks(scenario.id)

  if (isLoading) return <div className="h-64 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
  if (isError || !risks) {
    return (
      <div className="rounded-2xl bg-red-50 p-6 text-red-700 dark:bg-red-950 dark:text-red-300">
        Impossible de charger les risques.
      </div>
    )
  }

  const scores = risks.map((r) => r.probability * r.impact)
  const highCount = scores.filter((s) => criticalityLevel(s) === 'eleve').length
  const average = scores.length ? (scores.reduce((a, b) => a + b, 0) / scores.length).toFixed(1) : '0'
  const maxScore = scores.length ? Math.max(...scores) : 0

  const impacts = [5, 4, 3, 2, 1]
  const probabilities = [1, 2, 3, 4, 5]

  return (
    <div className="space-y-6">
      <div className="grid gap-4 sm:grid-cols-3">
        <StatCard label="Risques identifiés" value={String(risks.length)} icon={ShieldAlert} />
        <StatCard
          label="Risques élevés"
          value={String(highCount)}
          hint="Criticité de 15 à 25"
          icon={Flame}
          tone={highCount > 0 ? 'bad' : 'good'}
        />
        <StatCard label="Criticité moyenne" value={`${average} / 25`} hint={`Maximum : ${maxScore}`} icon={Gauge} tone="warn" />
      </div>

      <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-4 font-bold">Matrice de criticité</h2>
        <div className="overflow-x-auto">
          <div className="min-w-[480px]">
            <div className="grid grid-cols-[90px_repeat(5,1fr)] gap-1">
              {impacts.map((impact) => (
                <div key={impact} className="contents">
                  <div className="flex items-center justify-end pr-2 text-xs text-slate-500">
                    {impact} · {axis[impact - 1]}
                  </div>
                  {probabilities.map((prob) => {
                    const cellRisks = risks
                      .map((r, index) => ({ r, index }))
                      .filter(({ r }) => r.probability === prob && r.impact === impact)
                    return (
                      <div
                        key={prob}
                        className={`flex min-h-[56px] flex-wrap content-center items-center justify-center gap-1 rounded-lg p-1 ${levelCell[criticalityLevel(prob * impact)]}`}
                      >
                        {cellRisks.map(({ r, index }) => (
                          <span
                            key={r.id}
                            title={r.title}
                            className="flex h-8 w-8 items-center justify-center rounded-full bg-white text-xs font-bold text-slate-800 shadow dark:bg-slate-900 dark:text-slate-100"
                          >
                            R{index + 1}
                          </span>
                        ))}
                      </div>
                    )
                  })}
                </div>
              ))}
              <div />
              {probabilities.map((prob) => (
                <div key={prob} className="pt-1 text-center text-xs text-slate-500">
                  {prob} · {axis[prob - 1]}
                </div>
              ))}
            </div>
            <p className="mt-2 text-center text-xs text-slate-500">
              Probabilité (horizontal) × Impact (vertical)
            </p>
          </div>
        </div>
        <div className="mt-4 flex flex-wrap gap-4 text-xs text-slate-500">
          <span className="flex items-center gap-2"><span className="h-3 w-5 rounded bg-emerald-300" /> 1 à 5 : faible</span>
          <span className="flex items-center gap-2"><span className="h-3 w-5 rounded bg-amber-300" /> 6 à 12 : modéré</span>
          <span className="flex items-center gap-2"><span className="h-3 w-5 rounded bg-red-400" /> 15 à 25 : élevé</span>
        </div>
      </div>

      <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <table className="w-full min-w-[900px] text-left text-sm">
          <thead className="border-b border-slate-200 text-xs uppercase text-slate-500 dark:border-slate-800">
            <tr>
              <th className="px-4 py-3">ID</th>
              <th className="px-4 py-3">Risque</th>
              <th className="px-4 py-3">Catégorie</th>
              <th className="px-4 py-3 text-center">P</th>
              <th className="px-4 py-3 text-center">I</th>
              <th className="px-4 py-3">Criticité</th>
              <th className="px-4 py-3">Mesure préventive</th>
            </tr>
          </thead>
          <tbody>
            {risks.map((r, index) => {
              const score = r.probability * r.impact
              const level = criticalityLevel(score)
              return (
                <tr key={r.id} className="border-b border-slate-100 last:border-0 dark:border-slate-800">
                  <td className="px-4 py-3 font-bold text-indigo-600">R{index + 1}</td>
                  <td className="px-4 py-3">
                    <p className="font-medium">{r.title}</p>
                    <p className="text-xs text-slate-500">{r.description}</p>
                  </td>
                  <td className="px-4 py-3">{categoryLabel[r.category]}</td>
                  <td className="px-4 py-3 text-center">{r.probability}</td>
                  <td className="px-4 py-3 text-center">{r.impact}</td>
                  <td className="px-4 py-3">
                    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${levelBadge[level]}`}>
                      {score} · {levelLabel[level]}
                    </span>
                  </td>
                  <td className="px-4 py-3 text-slate-500">{r.mitigation ?? '—'}</td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default function RisksPage() {
  return (
    <ScenarioGate title="Risques" description="Registre des risques et matrice de criticité (probabilité × impact).">
      {(scenario) => <Content scenario={scenario} />}
    </ScenarioGate>
  )
}