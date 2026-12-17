import { Clock, Flag, ShieldAlert, Sparkles, Trophy, Wallet } from 'lucide-react'
import ReportActions from '../components/ReportActions'
import type { ReactNode } from 'react'
import {
  CartesianGrid,
  Legend,
  Line,
  LineChart,
  ReferenceLine,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts'
import { Link } from 'react-router-dom'
import EventEntry from '../components/EventEntry'
import ScenarioGate from '../components/ScenarioGate'
import StatCard from '../components/StatCard'
import { useSimulation } from '../hooks/useSimulation'
import { buildFinalReport, type SimState } from '../lib/engine'
import { money } from '../lib/format'

function grade(score: number): { letter: string; label: string; color: string } {
  if (score >= 85) return { letter: 'A', label: 'Excellent pilotage', color: 'bg-emerald-500' }
  if (score >= 70) return { letter: 'B', label: 'Bon pilotage', color: 'bg-lime-500' }
  if (score >= 55) return { letter: 'C', label: 'Pilotage correct', color: 'bg-amber-500' }
  if (score >= 40) return { letter: 'D', label: 'Pilotage fragile', color: 'bg-orange-500' }
  return { letter: 'E', label: 'Projet en difficulté', color: 'bg-red-500' }
}

function ChartCard({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <h2 className="mb-4 font-bold">{title}</h2>
      <div className="h-64 text-slate-500">{children}</div>
    </div>
  )
}

const tick = { fill: 'currentColor', fontSize: 12 }

function DashboardView({ sim }: { sim: SimState }) {
  const ind = sim.indicators
  const finished = sim.status === 'terminee'
  const report = buildFinalReport(sim)
  const g = grade(ind.score)
  const resourceNames = Object.fromEntries(sim.resources.map((r) => [r.id, r.name]))

  const data = sim.history.map((h) => ({
    day: h.day,
    avancement: Math.round(h.indicators.progressPercent),
    qualite: Math.round(h.indicators.quality),
    score: h.indicators.score,
    depense: Math.round(h.indicators.budgetSpent),
    valeur: Math.round(h.indicators.budgetSpent + h.indicators.budgetVariance),
    retard: h.indicators.scheduleSlippageDays,
  }))

  const triggered = sim.risks.filter((r) => r.triggered).length

  return (
    <div className="space-y-6">
      {/* Résumé */}
      <div className="flex flex-wrap items-center gap-6 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className={`flex h-20 w-20 items-center justify-center rounded-2xl text-4xl font-bold text-white ${g.color}`}>
          {g.letter}
        </div>
        <div className="min-w-0 flex-1">
          <p className="text-sm text-slate-500">{finished ? 'Bilan final' : 'Bilan provisoire'} · jour {sim.currentDay}</p>
          <p className="text-2xl font-bold">
            {g.label} · {ind.score} / 100
          </p>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">{report.summary}</p>
        </div>
        {!finished && (
          <Link to="/simulation" className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
            Retour à la simulation
          </Link>
        )}
      </div>
      <ReportActions sim={sim} />
      {/* Les 4 dimensions de la charte */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Délais"
          value={`J${sim.projectedEnd}`}
          hint={`Cible J${sim.deadlineDays} · écart au plan ${ind.scheduleSlippageDays > 0 ? '+' : ''}${ind.scheduleSlippageDays} j`}
          icon={Clock}
          tone={sim.projectedEnd > sim.deadlineDays ? 'bad' : ind.scheduleSlippageDays > 0 ? 'warn' : 'good'}
        />
        <StatCard
          label="Coûts"
          value={money.format(ind.budgetSpent)}
          hint={`Budget ${money.format(sim.totalBudget)} · écart ${money.format(ind.budgetVariance)}`}
          icon={Wallet}
          tone={ind.budgetSpent > sim.totalBudget ? 'bad' : ind.budgetVariance < 0 ? 'warn' : 'good'}
        />
        <StatCard
          label="Qualité"
          value={`${Math.round(ind.quality)} / 100`}
          icon={Sparkles}
          tone={ind.quality >= 75 ? 'good' : ind.quality >= 50 ? 'warn' : 'bad'}
        />
        <StatCard
          label="Risques"
          value={`${triggered} / ${sim.risks.length}`}
          hint={`réalisés · exposition restante ${Math.round(ind.riskExposure)} %`}
          icon={ShieldAlert}
          tone={triggered >= 3 ? 'bad' : triggered > 0 ? 'warn' : 'good'}
        />
      </div>

      {/* Graphiques */}
      <div className="grid gap-6 lg:grid-cols-2">
        <ChartCard title="Avancement, qualité et score">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ left: -10, right: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="currentColor" strokeOpacity={0.15} />
              <XAxis dataKey="day" tick={tick} />
              <YAxis domain={[0, 100]} tick={tick} />
              <Tooltip labelFormatter={(d) => `Jour ${d}`} />
              <Legend />
              <Line type="monotone" dataKey="avancement" name="Avancement %" stroke="#6366f1" dot={false} strokeWidth={2} />
              <Line type="monotone" dataKey="qualite" name="Qualité" stroke="#10b981" dot={false} strokeWidth={2} />
              <Line type="monotone" dataKey="score" name="Score" stroke="#f59e0b" dot={false} strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <ChartCard title="Coûts : dépensé et valeur produite">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart data={data} margin={{ left: 10, right: 10 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="currentColor" strokeOpacity={0.15} />
              <XAxis dataKey="day" tick={tick} />
              <YAxis tick={tick} tickFormatter={(v) => `${Math.round(Number(v) / 1000)} k€`} />
              <Tooltip labelFormatter={(d) => `Jour ${d}`} formatter={(v) => money.format(Number(v))} />
              <Legend />
              <ReferenceLine y={sim.totalBudget} stroke="#ef4444" strokeDasharray="5 5" ifOverflow="extendDomain" label={{ value: 'Budget', fill: '#ef4444', fontSize: 12 }} />
              <Line type="monotone" dataKey="depense" name="Dépensé" stroke="#ef4444" dot={false} strokeWidth={2} />
              <Line type="monotone" dataKey="valeur" name="Valeur produite" stroke="#6366f1" dot={false} strokeWidth={2} />
            </LineChart>
          </ResponsiveContainer>
        </ChartCard>

        <div className="lg:col-span-2">
          <ChartCard title="Retard par rapport au planning initial (jours)">
            <ResponsiveContainer width="100%" height="100%">
              <LineChart data={data} margin={{ left: -10, right: 10 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="currentColor" strokeOpacity={0.15} />
                <XAxis dataKey="day" tick={tick} />
                <YAxis tick={tick} allowDecimals={false} />
                <Tooltip labelFormatter={(d) => `Jour ${d}`} />
                <ReferenceLine y={0} stroke="#10b981" strokeDasharray="5 5" />
                <Line type="stepAfter" dataKey="retard" name="Retard (j)" stroke="#f97316" dot={false} strokeWidth={2} />
              </LineChart>
            </ResponsiveContainer>
          </ChartCard>
        </div>
      </div>

      {/* Goulots, événements, décisions */}
      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 font-bold">Goulots de ressources</h2>
          {sim.bottlenecks.length === 0 ? (
            <p className="text-sm text-slate-500">Aucune ressource surchargée à ce stade.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {sim.bottlenecks.map((b) => (
                <li key={b.resourceId} className="flex justify-between rounded-xl bg-amber-50 p-3 dark:bg-amber-950/40">
                  <span className="font-medium">{resourceNames[b.resourceId]}</span>
                  <span className="text-amber-700 dark:text-amber-300">surcharge de {b.overloadPercent} %</span>
                </li>
              ))}
            </ul>
          )}

          <h2 className="mb-3 mt-6 font-bold">Décisions prises ({sim.decisions.length})</h2>
          {sim.decisions.length === 0 ? (
            <p className="text-sm text-slate-500">Aucune décision n'a été prise.</p>
          ) : (
            <ul className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
              {sim.decisions.map((d) => (
                <li key={d.id} className="flex justify-between gap-3 py-2">
                  <span>{d.label}</span>
                  <span className="shrink-0 text-xs text-slate-500">J{d.day}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <h2 className="mb-3 font-bold">Événements marquants ({report.keyEvents.length})</h2>
          {report.keyEvents.length === 0 ? (
            <p className="text-sm text-slate-500">Aucun événement marquant pour l'instant.</p>
          ) : (
            <ul className="max-h-96 space-y-2 overflow-y-auto pr-1">
              {report.keyEvents.map((e) => (
                <li key={e.id}>
                  <EventEntry event={e} resourceNames={resourceNames} />
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      {finished && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-indigo-200 bg-indigo-50 p-5 dark:border-indigo-900 dark:bg-indigo-950/40">
          <div className="flex items-center gap-3">
            <Trophy className="text-indigo-600" />
            <p className="text-sm">
              Rejoue le même scénario avec d'autres décisions pour comparer : les résultats changent selon tes choix.
            </p>
          </div>
          <Link to="/simulation" className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700">
            <Flag size={16} /> Retour à la simulation pour rejouer
          </Link>
        </div>
      )}
    </div>
  )
}

function Content({ scenarioId }: { scenarioId: string }) {
  const { sim } = useSimulation()
  if (!sim || sim.scenarioId !== scenarioId) {
    return (
      <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 p-12 text-center dark:border-slate-700">
        <Trophy size={32} className="text-slate-400" />
        <p className="mt-3 font-medium">Pas encore de données</p>
        <p className="text-sm text-slate-500">Lance la simulation pour alimenter le tableau de bord.</p>
        <Link
          to="/simulation"
          className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          Aller à la simulation
        </Link>
      </div>
    )
  }
  return <DashboardView sim={sim} />
}

export default function DashboardPage() {
  return (
    <ScenarioGate title="Tableau de bord" description="Délais, coûts, qualité, risques : l'effet de tes décisions.">
      {(scenario) => <Content scenarioId={scenario.id} />}
    </ScenarioGate>
  )
}