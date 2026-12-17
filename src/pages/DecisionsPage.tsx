import {
  ArrowLeftRight,
  Bot,
  Check,
  FastForward,
  Loader2,
  Pause,
  PiggyBank,
  Play,
  Scale,
  Scissors,
  Send,
  ShieldCheck,
  UserPlus,
  X,
  type LucideIcon,
} from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import DecisionDialog from '../components/DecisionDialog'
import PreviewPanel from '../components/PreviewPanel'
import ScenarioGate from '../components/ScenarioGate'
import { useSimulation } from '../hooks/useSimulation'
import { decisionOptions, type DecisionOption } from '../lib/decisions'
import { previewDecision, validateDecision, type SimState } from '../lib/engine'
import { aiService } from '../services/aiService'
import type { AiProposal, Decision, DecisionType } from '../types/simulation'

const icons: Partial<Record<DecisionType, LucideIcon>> = {
  ajouter_ressource: UserPlus,
  accelerer_activite: FastForward,
  reduire_perimetre: Scissors,
  reaffecter_ressource: ArrowLeftRight,
  mitiger_risque: ShieldCheck,
  augmenter_budget: PiggyBank,
}

const examples = [
  'Ajoute un renfort sur le backend',
  'Accélère les tests',
  'Mitige le risque le plus critique',
  'Ajoute 5000 euros au budget',
]

const statusInfo: Record<AiProposal['status'], { label: string; style: string }> = {
  en_attente: { label: 'À valider', style: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300' },
  validee: { label: 'Validée et exécutée', style: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300' },
  refusee: { label: 'Refusée', style: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300' },
  invalide: { label: 'Non exécutable', style: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300' },
}

function ProposalCard({
  proposal,
  sim,
  onValidate,
  onRefuse,
}: {
  proposal: AiProposal
  sim: SimState
  onValidate: (p: AiProposal) => void
  onRefuse: (p: AiProposal) => void
}) {
  const pending = proposal.status === 'en_attente'
  const decision = proposal.interpretedDecision

  const preview = useMemo(() => {
    if (!pending || !decision) return null
    return validateDecision(sim, decision) === null ? previewDecision(sim, decision) : null
  }, [pending, decision, sim])

  return (
    <div className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="text-sm italic text-slate-500">« {proposal.rawText} »</p>
        <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${statusInfo[proposal.status].style}`}>
          {statusInfo[proposal.status].label}
        </span>
      </div>

      <p className="mt-2 text-sm">{proposal.explanation}</p>
      {decision && <p className="mt-1 text-sm font-semibold text-indigo-600">{decision.label}</p>}

      {preview && (
        <div className="mt-3">
          <PreviewPanel preview={preview} />
        </div>
      )}

      {pending && decision && (
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            L'IA ne fait que proposer : rien n'est exécuté sans ta validation.
          </p>
          <div className="flex gap-2">
            <button
              onClick={() => onRefuse(proposal)}
              className="flex items-center gap-1 rounded-xl px-3 py-2 text-sm text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
            >
              <X size={16} /> Refuser
            </button>
            <button
              onClick={() => onValidate(proposal)}
              className="flex items-center gap-1 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              <Check size={16} /> Valider et exécuter
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

function DecisionsView({ sim }: { sim: SimState }) {
  const { decide, pause, start } = useSimulation()
  const [text, setText] = useState('')
  const [loading, setLoading] = useState(false)
  const [proposals, setProposals] = useState<AiProposal[]>([])
  const [dialog, setDialog] = useState<DecisionOption | null>(null)

  const finished = sim.status === 'terminee'
  const running = sim.status === 'en_cours'

  const updateProposal = (id: string, patch: Partial<AiProposal>) =>
    setProposals((list) => list.map((p) => (p.id === id ? { ...p, ...patch } : p)))

  const interpret = async (input: string) => {
    const value = input.trim()
    if (!value || loading) return
    setLoading(true)
    try {
      const proposal = await aiService.interpret(value, sim)
      setProposals((list) => [proposal, ...list])
      setText('')
    } catch {
      setProposals((list) => [
        {
          id: `err-${Date.now()}`,
          rawText: value,
          interpretedDecision: null,
          status: 'invalide',
          explanation: "Le service d'IA est injoignable pour le moment. Utilise les décisions manuelles ci-dessous.",
        },
        ...list,
      ])
    } finally {
      setLoading(false)
    }
  }

  const validate = (p: AiProposal) => {
    const d = p.interpretedDecision
    if (!d) return
    const error = validateDecision(sim, d)
    if (error) {
      updateProposal(p.id, { status: 'invalide', explanation: error })
      return
    }
    decide({ ...d, day: sim.currentDay })
    updateProposal(p.id, { status: 'validee' })
  }

  const confirmManual = (decision: Decision) => {
    decide(decision)
    setDialog(null)
  }

  return (
    <div className="space-y-8">
      {/* Horloge */}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <p className="text-sm">
          <span className="font-semibold">Jour {sim.currentDay}</span> · fin estimée J{sim.projectedEnd} · score{' '}
          {sim.indicators.score}/100
        </p>
        {!finished && (
          <button
            onClick={running ? pause : start}
            className="flex items-center gap-2 rounded-xl bg-slate-100 px-4 py-2 text-sm font-medium hover:bg-slate-200 dark:bg-slate-800 dark:hover:bg-slate-700"
          >
            {running ? <Pause size={16} /> : <Play size={16} />}
            {running ? 'Mettre en pause pour réfléchir' : 'Reprendre la simulation'}
          </button>
        )}
      </div>

      {finished && (
        <p className="rounded-2xl bg-slate-100 p-4 text-sm dark:bg-slate-800">
          La simulation est terminée : il n'est plus possible de prendre de décisions.{' '}
          <Link to="/dashboard" className="font-medium text-indigo-600 underline">Voir le bilan</Link>
        </p>
      )}

      {/* Assistant IA */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-4 flex items-center gap-3">
          <div className="rounded-xl bg-indigo-100 p-2.5 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300">
            <Bot size={20} />
          </div>
          <div>
            <h2 className="font-bold">Assistant IA</h2>
            <p className="text-sm text-slate-500">Écris ta décision en langage naturel. L'IA l'interprète, tu valides.</p>
          </div>
        </div>

        <div className="flex gap-2">
          <input
            value={text}
            onChange={(e) => setText(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && interpret(text)}
            disabled={finished}
            placeholder="Ex : ajoute un renfort sur le développement backend"
            className="flex-1 rounded-xl border border-slate-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:focus:ring-indigo-900"
          />
          <button
            onClick={() => interpret(text)}
            disabled={loading || !text.trim() || finished}
            className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            {loading ? <Loader2 size={16} className="animate-spin" /> : <Send size={16} />}
            Interpréter
          </button>
        </div>

        <div className="mt-3 flex flex-wrap gap-2">
          {examples.map((ex) => (
            <button
              key={ex}
              onClick={() => setText(ex)}
              disabled={finished}
              className="rounded-lg bg-slate-100 px-2.5 py-1 text-xs text-slate-600 hover:bg-slate-200 disabled:opacity-50 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700"
            >
              {ex}
            </button>
          ))}
        </div>

        {proposals.length > 0 && (
          <div className="mt-5 space-y-3">
            {proposals.map((p) => (
              <ProposalCard
                key={p.id}
                proposal={p}
                sim={sim}
                onValidate={validate}
                onRefuse={(prop) => updateProposal(prop.id, { status: 'refusee' })}
              />
            ))}
          </div>
        )}
      </section>

      {/* Décisions manuelles */}
      <section>
        <h2 className="mb-1 text-lg font-bold">Décisions manuelles</h2>
        <p className="mb-4 text-sm text-slate-500">
          Chaque décision a un compromis. Tu vois ses effets estimés avant de l'appliquer.
        </p>
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {decisionOptions.map((option) => {
            const Icon = icons[option.type] ?? Scale
            return (
              <button
                key={option.type}
                onClick={() => setDialog(option)}
                disabled={finished}
                className="rounded-2xl border border-slate-200 bg-white p-5 text-left shadow-sm transition-shadow hover:shadow-md disabled:opacity-50 dark:border-slate-800 dark:bg-slate-900"
              >
                <div className="mb-3 inline-flex rounded-xl bg-indigo-100 p-2.5 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300">
                  <Icon size={20} />
                </div>
                <h3 className="font-bold">{option.title}</h3>
                <p className="mt-1 text-sm text-slate-500">{option.description}</p>
                <p className="mt-3 text-xs text-amber-700 dark:text-amber-300">{option.tradeoff}</p>
              </button>
            )
          })}
        </div>
      </section>

      {/* Historique */}
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-900">
        <h2 className="mb-3 font-bold">Décisions prises ({sim.decisions.length})</h2>
        {sim.decisions.length === 0 ? (
          <p className="text-sm text-slate-500">Aucune décision pour l'instant.</p>
        ) : (
          <ul className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
            {[...sim.decisions].reverse().map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-3 py-2">
                <span>{d.label}</span>
                <span className="shrink-0 text-xs text-slate-500">
                  Jour {d.day} · {d.source === 'ia' ? 'via IA' : 'manuelle'}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>

      {dialog && (
        <DecisionDialog sim={sim} option={dialog} onClose={() => setDialog(null)} onConfirm={confirmManual} />
      )}
    </div>
  )
}

function Content({ scenarioId }: { scenarioId: string }) {
  const { sim } = useSimulation()
  if (!sim || sim.scenarioId !== scenarioId) {
    return (
      <div className="flex flex-col items-center rounded-2xl border border-dashed border-slate-300 p-12 text-center dark:border-slate-700">
        <Scale size={32} className="text-slate-400" />
        <p className="mt-3 font-medium">Aucune simulation en cours</p>
        <p className="text-sm text-slate-500">Lance d'abord la simulation pour pouvoir prendre des décisions.</p>
        <Link
          to="/simulation"
          className="mt-4 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          Aller à la simulation
        </Link>
      </div>
    )
  }
  return <DecisionsView sim={sim} />
}

export default function DecisionsPage() {
  return (
    <ScenarioGate title="Décisions" description="Réagis aux imprévus : décisions manuelles ou instructions en langage naturel.">
      {(scenario) => <Content scenarioId={scenario.id} />}
    </ScenarioGate>
  )
}