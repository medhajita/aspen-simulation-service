import { AlertTriangle, ArrowLeft, Loader2, Save } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import ActivitiesEditor from '../components/editor/ActivitiesEditor'
import ResourcesEditor from '../components/editor/ResourcesEditor'
import RisksEditor from '../components/editor/RisksEditor'
import { cardClass, fieldClass, labelClass } from '../components/editor/styles'
import { useRisks } from '../hooks/useRisks'
import { useSaveScenario } from '../hooks/useScenarioMutations'
import { useScenario } from '../hooks/useScenarios'
import { useSelectedScenario } from '../hooks/useSelectedScenario'
import { useSimulation } from '../hooks/useSimulation'
import { isCustomId, newScenarioId } from '../lib/customScenarios'
import { money } from '../lib/format'
import { computePlanning } from '../lib/planning'
import { validateScenario } from '../lib/validateScenario'
import { USE_MOCK } from '../services/api'
import type { Activity, Assignment, Difficulty, Resource, Scenario } from '../types/project'
import type { Risk } from '../types/simulation'

type Mode = 'create' | 'edit' | 'copy'
type Tab = 'general' | 'activities' | 'resources' | 'risks'

interface Draft {
  title: string
  description: string
  difficulty: Difficulty
  totalBudget: number
  deadlineDays: number
  tagsText: string
  activities: Activity[]
  resources: Resource[]
  assignments: Assignment[]
  risks: Risk[]
}

const emptyDraft: Draft = {
  title: '',
  description: '',
  difficulty: 'moyen',
  totalBudget: 50000,
  deadlineDays: 60,
  tagsText: '',
  activities: [],
  resources: [],
  assignments: [],
  risks: [],
}

const tabs: { id: Tab; label: string }[] = [
  { id: 'general', label: 'Informations' },
  { id: 'activities', label: 'Activités' },
  { id: 'resources', label: 'Ressources' },
  { id: 'risks', label: 'Risques' },
]

function EditorForm({ initial, mode, sourceId }: { initial: Draft; mode: Mode; sourceId?: string }) {
  const navigate = useNavigate()
  const { select } = useSelectedScenario()
  const { sim, clear } = useSimulation()
  const save = useSaveScenario()

  const [draft, setDraft] = useState<Draft>(initial)
  const [tab, setTab] = useState<Tab>('general')
  const [showErrors, setShowErrors] = useState(false)

  const patch = (change: Partial<Draft>) => setDraft((d) => ({ ...d, ...change }))

  const result = useMemo(() => validateScenario(draft), [draft])
  const planning = useMemo(() => computePlanning(draft.activities), [draft.activities])
  const plannedCost = draft.activities.reduce((sum, a) => sum + a.plannedCost, 0)

  const handleSave = () => {
    setShowErrors(true)
    if (result.errors.length > 0) return

    const id = mode === 'edit' && sourceId ? sourceId : newScenarioId()
    const validResourceIds = new Set(draft.resources.map((r) => r.id))
    const validActivityIds = new Set(draft.activities.map((a) => a.id))
    const assignments = draft.assignments.filter(
      (x) => validResourceIds.has(x.resourceId) && validActivityIds.has(x.activityId),
    )

    const scenario: Scenario = {
      id,
      title: draft.title.trim(),
      description: draft.description.trim(),
      difficulty: draft.difficulty,
      totalBudget: draft.totalBudget,
      deadlineDays: draft.deadlineDays,
      tags: draft.tagsText
        .split(',')
        .map((t) => t.trim())
        .filter(Boolean),
      activities: draft.activities.map((a) => ({
        ...a,
        name: a.name.trim(),
        progress: 0,
        actualCost: 0,
        status: 'a_faire' as const,
        startDay: undefined,
        endDay: undefined,
        requiredResourceIds: [...new Set(assignments.filter((x) => x.activityId === a.id).map((x) => x.resourceId))],
      })),
      resources: draft.resources.map((r) => ({ ...r, name: r.name.trim(), available: true })),
      assignments,
    }
    const risks = draft.risks.map((r) => ({ ...r, title: r.title.trim(), triggered: false }))

    save.mutate(
      { scenario, risks, isNew: mode !== 'edit' },
      {
        onSuccess: () => {
          if (mode === 'edit') {
            if (sim && sim.scenarioId === id) clear() // la simulation en cours n'est plus à jour
          } else {
            select(id)
          }
          navigate('/scenarios')
        },
      },
    )
  }

  const heading =
    mode === 'create' ? 'Créer un scénario' : mode === 'edit' ? 'Modifier le scénario' : 'Personnaliser une copie'

  return (
    <div className="mx-auto max-w-5xl">
      <Link to="/scenarios" className="mb-4 inline-flex items-center gap-2 text-sm text-slate-500 hover:text-indigo-600">
        <ArrowLeft size={16} /> Retour aux scénarios
      </Link>

      <div className="mb-6">
        <h1 className="text-3xl font-bold">{heading}</h1>
        {mode === 'copy' && (
          <p className="mt-1 text-sm text-slate-500">
            Ce scénario fourni avec ASPEN n'est pas modifiable directement : tes changements seront enregistrés dans une
            copie.
          </p>
        )}
      </div>

      {/* Résumé en direct */}
      <div className="mb-6 grid gap-3 sm:grid-cols-3">
        <div className={cardClass}>
          <p className="text-xs text-slate-500">Durée du planning</p>
          <p className="text-lg font-bold">
            {draft.activities.length ? `${Math.ceil(planning.totalDays)} jours` : '—'}
            <span className="text-sm font-normal text-slate-500"> / délai {draft.deadlineDays} j</span>
          </p>
        </div>
        <div className={cardClass}>
          <p className="text-xs text-slate-500">Coût prévu</p>
          <p className="text-lg font-bold">
            {money.format(plannedCost)}
            <span className="text-sm font-normal text-slate-500"> / {money.format(draft.totalBudget)}</span>
          </p>
        </div>
        <div className={cardClass}>
          <p className="text-xs text-slate-500">Contenu</p>
          <p className="text-lg font-bold">
            {draft.activities.length} act. · {draft.resources.length} res. · {draft.risks.length} risques
          </p>
        </div>
      </div>

      {/* Onglets */}
      <div className="mb-6 flex flex-wrap gap-2">
        {tabs.map((t) => (
          <button
            key={t.id}
            onClick={() => setTab(t.id)}
            className={`rounded-xl px-4 py-2 text-sm font-medium transition-colors ${
              tab === t.id
                ? 'bg-indigo-600 text-white'
                : 'text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'general' && (
        <div className={`${cardClass} grid gap-4 sm:grid-cols-2`}>
          <div className="sm:col-span-2">
            <label className={labelClass}>Titre du scénario</label>
            <input
              value={draft.title}
              onChange={(e) => patch({ title: e.target.value })}
              placeholder="Ex : Organisation d'un festival étudiant"
              className={fieldClass}
            />
          </div>
          <div className="sm:col-span-2">
            <label className={labelClass}>Description</label>
            <textarea
              rows={3}
              value={draft.description}
              onChange={(e) => patch({ description: e.target.value })}
              className={fieldClass}
            />
          </div>
          <div>
            <label className={labelClass}>Difficulté</label>
            <select
              value={draft.difficulty}
              onChange={(e) => patch({ difficulty: e.target.value as Difficulty })}
              className={fieldClass}
            >
              <option value="facile">Facile</option>
              <option value="moyen">Moyen</option>
              <option value="difficile">Difficile</option>
            </select>
          </div>
          <div>
            <label className={labelClass}>Étiquettes (séparées par des virgules)</label>
            <input
              value={draft.tagsText}
              onChange={(e) => patch({ tagsText: e.target.value })}
              placeholder="Ex : Événementiel, Débutant"
              className={fieldClass}
            />
          </div>
          <div>
            <label className={labelClass}>Budget total (€)</label>
            <input
              type="number"
              min={1}
              value={draft.totalBudget}
              onChange={(e) => patch({ totalBudget: Number(e.target.value) })}
              className={fieldClass}
            />
          </div>
          <div>
            <label className={labelClass}>Délai cible (jours)</label>
            <input
              type="number"
              min={1}
              value={draft.deadlineDays}
              onChange={(e) => patch({ deadlineDays: Number(e.target.value) })}
              className={fieldClass}
            />
          </div>
        </div>
      )}

      {tab === 'activities' && (
        <ActivitiesEditor
          activities={draft.activities}
          resources={draft.resources}
          assignments={draft.assignments}
          onChange={(activities, assignments) => patch({ activities, assignments })}
        />
      )}

      {tab === 'resources' && (
        <ResourcesEditor
          resources={draft.resources}
          assignments={draft.assignments}
          onChange={(resources, assignments) => patch({ resources, assignments })}
        />
      )}

      {tab === 'risks' && <RisksEditor risks={draft.risks} onChange={(risks) => patch({ risks })} />}

      {/* Messages */}
      <div className="mt-8 space-y-3">
        {showErrors && result.errors.length > 0 && (
          <div className="rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300">
            <p className="font-semibold">À corriger avant d'enregistrer :</p>
            <ul className="mt-1 list-inside list-disc">
              {result.errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          </div>
        )}
        {result.warnings.length > 0 && (
          <div className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
            <p className="flex items-center gap-2 font-semibold">
              <AlertTriangle size={16} /> À vérifier (n'empêche pas l'enregistrement)
            </p>
            <ul className="mt-1 list-inside list-disc">
              {result.warnings.map((w) => (
                <li key={w}>{w}</li>
              ))}
            </ul>
          </div>
        )}
        {save.isError && (
          <p className="rounded-2xl bg-red-50 p-4 text-sm text-red-700 dark:bg-red-950 dark:text-red-300">
            L'enregistrement a échoué. Réessaie.
          </p>
        )}
      </div>

      <div className="mt-6 flex justify-end gap-3">
        <Link
          to="/scenarios"
          className="rounded-xl px-4 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          Annuler
        </Link>
        <button
          onClick={handleSave}
          disabled={save.isPending}
          className="flex items-center gap-2 rounded-xl bg-indigo-600 px-5 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60"
        >
          {save.isPending ? <Loader2 size={16} className="animate-spin" /> : <Save size={16} />}
          {mode === 'edit' ? 'Enregistrer les modifications' : 'Enregistrer le scénario'}
        </button>
      </div>
    </div>
  )
}

export default function ScenarioEditorPage() {
  const { id } = useParams()
  const scenarioQuery = useScenario(id ?? null)
  const risksQuery = useRisks(id ?? null)

  if (!id) return <EditorForm key="new" initial={emptyDraft} mode="create" />

  if (scenarioQuery.isLoading || risksQuery.isLoading) {
    return <div className="mx-auto h-64 max-w-5xl animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />
  }

  const scenario = scenarioQuery.data
  if (scenarioQuery.isError || !scenario) {
    return (
      <div className="mx-auto max-w-5xl rounded-2xl bg-red-50 p-6 text-red-700 dark:bg-red-950 dark:text-red-300">
        <p className="font-medium">Scénario introuvable.</p>
        <Link to="/scenarios" className="mt-2 inline-block text-sm underline">
          Retour aux scénarios
        </Link>
      </div>
    )
  }

  const mode: Mode = isCustomId(id) || !USE_MOCK ? 'edit' : 'copy'
  const initial: Draft = {
    title: mode === 'copy' ? `${scenario.title} (copie)` : scenario.title,
    description: scenario.description,
    difficulty: scenario.difficulty,
    totalBudget: scenario.totalBudget,
    deadlineDays: scenario.deadlineDays,
    tagsText: scenario.tags.join(', '),
    activities: scenario.activities,
    resources: scenario.resources,
    assignments: scenario.assignments,
    risks: risksQuery.data ?? [],
  }
  return <EditorForm key={id} initial={initial} mode={mode} sourceId={id} />
}