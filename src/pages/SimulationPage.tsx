import {
  AlertTriangle,
  Clock,
  Flag,
  Pause,
  Play,
  RotateCcw,
  Scale,
  ShieldAlert,
  Shuffle,
  Sparkles,
  TrendingUp,
  Trophy,
  Wallet,
} from 'lucide-react'
import { useMemo } from 'react'
import { Link } from 'react-router-dom'
import EventEntry from '../components/EventEntry'
import ScenarioGate from '../components/ScenarioGate'
import StatCard from '../components/StatCard'
import { useRisks } from '../hooks/useRisks'
import { useSimulation } from '../hooks/useSimulation'
import type { SimState } from '../lib/engine'
import { money } from '../lib/format'
import { statusLabel, statusStyle } from '../lib/status'
import type { Scenario } from '../types/project'
import type { Risk, SimulationSpeed } from '../types/simulation'

const speeds: SimulationSpeed[] = [1, 2, 5, 10]

function SimulationView({
  sim,
  scenario,
  risks,
}: {
  sim: SimState
  scenario: Scenario
  risks: Risk[] | undefined
}) {
  const { init, start, pause, setSpeed } = useSimulation()
  const ind = sim.indicators
  const running = sim.status === 'en_cours'
  const finished = sim.status === 'terminee'

  const resourceNames = useMemo(
    () => Object.fromEntries(sim.resources.map((r) => [r.id, r.name])),
    [sim.resources],
  )

  const journal = useMemo(() => {
    const items = [
      ...sim.events.map((e) => ({ kind: 'event' as const, key: e.id, day: e.day, event: e })),
      ...sim.decisions.map((d) => ({ kind: 'decision' as const, key: d.id, day: d.day, decision: d })),
    ]
    return items.sort((a, b) => b.day - a.day).slice(0, 40)
  }, [sim.events, sim.decisions])

  const majorEvents = sim.events.filter((e) => sim.newEventIds.includes(e.id) && e.severity === 'elevee')
  const timePercent = Math.min(100, (sim.currentDay / sim.deadlineDays) * 100)
  const overdue = sim.currentDay > sim.deadlineDays
  const triggered = sim.risks.filter((r) => r.triggered).length

  const restart = (seed?: number) => {
    if (risks) init(scenario, risks, seed)
  }

  return (
    <div className="space-y-6">
      {/* Commandes */}
      <div className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="flex items-center gap-4">
          <div>
            <p className="text-xs uppercase text-slate-500">Jour</p>
            <p className="text-3xl font-bold tabular-nums">
              {sim.currentDay}
              <span className="text-base font-normal text-slate-500"> / {sim.deadlineDays}</span>
            </p>
          </div>
          {finished ? (
            <span className="rounded-full bg-emerald-100 px-3 py-1 text-xs font-semibold text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">
              Terminée
            </span>
          ) : running ? (
            <span className="rounded-full bg-indigo-100 px-3 py-1 text-xs font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
              En cours
            </span>
          ) : (
            <span className="rounded-full bg-amber-100 px-3 py-1 text-xs font-semibold text-amber-700 dark:bg-amber-950 dark:text-amber-300">
              {sim.status === 'non_demarree' ? 'Prête' : 'En pause'}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!finished && (
            <button
              onClick={running ? pause : start}
              className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700"
            >
              {running ? <Pause size={16} /> : <Play size={16} />}
              {running ? 'Pause' : sim.status === 'non_demarree' ? 'Démarrer' : 'Reprendre'}
            </button>
          )}

          <div className="flex items-center gap-1 rounded-xl bg-slate-100 p-1 dark:bg-slate-800">
            {speeds.map((s) => (
              <button
                key={s}
                onClick={() => setSpeed(s)}
                className={`rounded-lg px-3 py-1.5 text-sm font-medium ${
                  sim.speed === s ? 'bg-white shadow dark:bg-slate-700' : 'text-slate-500'
                }`}
              >
                x{s}
              </button>
            ))}
          </div>

          <button
            onClick={() => restart()}
            className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            title="Recommencer avec les mêmes aléas"
          >
            <RotateCcw size={16} /> Recommencer
          </button>
          <button
            onClick={() => restart(Date.now() % 2147483647)}
            className="flex items-center gap-2 rounded-xl px-3 py-2.5 text-sm text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            title="Recommencer avec d'autres aléas"
          >
            <Shuffle size={16} /> Autres aléas
          </button>
        </div>
      </div>

      {/* Alertes */}
      {majorEvents.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-red-800 dark:border-red-900 dark:bg-red-950/40 dark:text-red-200">
          <div className="flex items-center gap-3">
            <AlertTriangle size={20} />
            <div>
              <p className="font-semibold">Événement majeur : « {majorEvents[0].title} »</p>
              <p className="text-sm">La simulation a été mise en pause pour te laisser réagir.</p>
            </div>
          </div>
          <Link
            to="/decisions"
            className="flex items-center gap-2 rounded-xl bg-red-600 px-4 py-2 text-sm font-medium text-white hover:bg-red-700"
          >
            <Scale size={16} /> Prendre une décision
          </Link>
        </div>
      )}

      {sim.bottlenecks.length > 0 && (
        <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
          <p className="font-semibold">Goulot de ressources</p>
          <ul className="mt-1 list-inside list-disc">
            {sim.bottlenecks.map((b) => (
              <li key={b.resourceId}>
                {resourceNames[b.resourceId]} est surchargé de {b.overloadPercent} % : ses activités avancent plus
                lentement.
              </li>
            ))}
          </ul>
        </div>
      )}

      {finished && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-emerald-800 dark:border-emerald-900 dark:bg-emerald-950/40 dark:text-emerald-200">
          <div className="flex items-center gap-3">
            <Flag size={20} />
            <div>
              <p className="font-semibold">Simulation terminée au jour {sim.currentDay}</p>
              <p className="text-sm">Score final : {ind.score} / 100. Consulte le bilan détaillé.</p>
            </div>
          </div>
          <Link
            to="/dashboard"
            className="rounded-xl bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700"
          >
            Voir le bilan
          </Link>
        </div>
      )}

      {/* Indicateurs */}
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatCard
          label="Avancement"
          value={`${Math.round(ind.progressPercent)} %`}
          hint={`${sim.activities.filter((a) => a.status === 'terminee').length} / ${sim.activities.length} activités terminées`}
          icon={TrendingUp}
        />
        <StatCard
          label="Délais"
          value={`Fin estimée : J${sim.projectedEnd}`}
          hint={`Cible : J${sim.deadlineDays} · écart au plan : ${ind.scheduleSlippageDays > 0 ? '+' : ''}${ind.scheduleSlippageDays} j`}
          icon={Clock}
          tone={sim.projectedEnd > sim.deadlineDays ? 'bad' : ind.scheduleSlippageDays > 0 ? 'warn' : 'good'}
        />
        <StatCard
          label="Coûts"
          value={money.format(ind.budgetVariance)}
          hint={`Écart budgétaire · dépensé ${money.format(ind.budgetSpent)} sur ${money.format(sim.totalBudget)}`}
          icon={Wallet}
          tone={ind.budgetVariance < -0.05 * sim.totalBudget ? 'bad' : ind.budgetVariance < 0 ? 'warn' : 'good'}
        />
        <StatCard
          label="Qualité"
          value={`${Math.round(ind.quality)} / 100`}
          icon={Sparkles}
          tone={ind.quality >= 75 ? 'good' : ind.quality >= 50 ? 'warn' : 'bad'}
        />
        <StatCard
          label="Risques"
          value={`${Math.round(ind.riskExposure)} %`}
          hint={`Exposition · ${triggered} réalisé(s) sur ${sim.risks.length}`}
          icon={ShieldAlert}
          tone={ind.riskExposure > 60 ? 'bad' : ind.riskExposure > 35 ? 'warn' : 'good'}
        />
        <StatCard
          label="Score global"
          value={`${ind.score} / 100`}
          icon={Trophy}
          tone={ind.score >= 75 ? 'good' : ind.score >= 50 ? 'warn' : 'bad'}
        />
      </div>

      {/* Barres */}
      <div className="grid gap-4 md:grid-cols-2">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-2 flex justify-between text-sm">
            <span className="font-medium">Avancement du projet</span>
            <span className="text-slate-500">{Math.round(ind.progressPercent)} %</span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div className="h-full rounded-full bg-indigo-500" style={{ width: `${ind.progressPercent}%` }} />
          </div>
        </div>
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
          <div className="mb-2 flex justify-between text-sm">
            <span className="font-medium">Temps écoulé</span>
            <span className={overdue ? 'font-semibold text-red-600' : 'text-slate-500'}>
              jour {sim.currentDay} sur {sim.deadlineDays}
            </span>
          </div>
          <div className="h-3 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className={`h-full rounded-full ${overdue ? 'bg-red-500' : timePercent > 85 ? 'bg-amber-500' : 'bg-emerald-500'}`}
              style={{ width: `${timePercent}%` }}
            />
          </div>
        </div>
      </div>

      {/* Activités et journal */}
      <div className="grid gap-6 xl:grid-cols-5">
        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 xl:col-span-3">
          <h2 className="mb-4 font-bold">Activités en direct</h2>
          <ul className="space-y-4">
            {sim.activities.map((a) => {
              const boost = sim.speedBoost[a.id]
              return (
                <li key={a.id}>
                  <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                    <span className="text-sm font-medium">{a.name}</span>
                    <span className="flex items-center gap-2">
                      {boost && boost > 1 && (
                        <span className="rounded-full bg-indigo-100 px-2 py-0.5 text-[11px] font-semibold text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                          Renfort x{boost.toFixed(2)}
                        </span>
                      )}
                      <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusStyle[a.status]}`}>
                        {statusLabel[a.status]}
                      </span>
                    </span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                    <div
                      className={`h-full rounded-full ${
                        a.status === 'terminee' ? 'bg-emerald-500' : a.status === 'bloquee' ? 'bg-red-500' : 'bg-indigo-500'
                      }`}
                      style={{ width: `${a.progress}%` }}
                    />
                  </div>
                  <p className="mt-1 text-xs text-slate-500">
                    {Math.round(a.progress)} %
                    {a.startDay !== undefined && ` · début J${a.startDay}`}
                    {a.endDay !== undefined && ` · fin J${a.endDay}`}
                    {` · coût réel ${money.format(a.actualCost)} / ${money.format(a.plannedCost)}`}
                  </p>
                </li>
              )
            })}
          </ul>
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900 xl:col-span-2">
          <h2 className="mb-4 font-bold">Journal du projet</h2>
          {journal.length === 0 ? (
            <p className="text-sm text-slate-500">Rien à signaler pour l'instant. Lance la simulation.</p>
          ) : (
            <ul className="max-h-[520px] space-y-2 overflow-y-auto pr-1">
              {journal.map((item) => (
                <li key={item.key}>
                  {item.kind === 'event' ? (
                    <EventEntry event={item.event} resourceNames={resourceNames} />
                  ) : (
                    <div className="flex items-start gap-2 rounded-xl border border-indigo-200 bg-indigo-50 p-3 dark:border-indigo-900 dark:bg-indigo-950/40">
                      <Scale size={18} className="mt-0.5 shrink-0 text-indigo-600" />
                      <div className="flex-1">
                        <div className="flex justify-between gap-2">
                          <p className="text-sm font-semibold">Décision</p>
                          <span className="text-xs text-slate-500">Jour {item.day}</span>
                        </div>
                        <p className="text-xs text-slate-600 dark:text-slate-300">
                          {item.decision.label}
                          {item.decision.source === 'ia' && ' (proposée par l’IA)'}
                        </p>
                      </div>
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </div>
  )
}

function Content({ scenario }: { scenario: Scenario }) {
  const { sim: raw, init, start } = useSimulation()
  const { data: risks } = useRisks(scenario.id)
  const sim = raw && raw.scenarioId === scenario.id ? raw : null

  if (sim) return <SimulationView sim={sim} scenario={scenario} risks={risks} />

  const launch = () => {
    if (!risks) return
    init(scenario, risks)
    start()
  }

  return (
    <div className="flex flex-col items-center rounded-2xl border border-slate-200 bg-white p-10 text-center shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className="rounded-2xl bg-indigo-100 p-4 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300">
        <Play size={32} />
      </div>
      <h2 className="mt-4 text-2xl font-bold">Prêt à piloter « {scenario.title} » ?</h2>
      <p className="mt-2 max-w-xl text-slate-500">
        Le projet avance jour après jour en temps accéléré. Des imprévus vont survenir : à toi d'arbitrer entre
        délais, coûts, qualité et risques. Tu pourras mettre en pause à tout moment pour prendre des décisions.
      </p>
      <dl className="mt-6 grid grid-cols-2 gap-6 text-sm sm:grid-cols-4">
        <div><dt className="text-slate-500">Budget</dt><dd className="font-bold">{money.format(scenario.totalBudget)}</dd></div>
        <div><dt className="text-slate-500">Délai</dt><dd className="font-bold">{scenario.deadlineDays} jours</dd></div>
        <div><dt className="text-slate-500">Activités</dt><dd className="font-bold">{scenario.activities.length}</dd></div>
        <div><dt className="text-slate-500">Risques</dt><dd className="font-bold">{risks ? risks.length : '…'}</dd></div>
      </dl>
      <button
        onClick={launch}
        disabled={!risks}
        className="mt-8 flex items-center gap-2 rounded-xl bg-indigo-600 px-6 py-3 font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
      >
        <Play size={18} /> Lancer la simulation
      </button>
    </div>
  )
}

export default function SimulationPage() {
  return (
    <ScenarioGate title="Simulation" description="Le projet avance en temps accéléré. Observe, mets en pause, décide.">
      {(scenario) => <Content scenario={scenario} />}
    </ScenarioGate>
  )
}