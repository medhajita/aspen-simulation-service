import { X } from 'lucide-react'
import { useMemo, useState } from 'react'
import { buildLabel, type DecisionOption } from '../lib/decisions'
import { previewDecision, validateDecision, type SimState } from '../lib/engine'
import type { Decision } from '../types/simulation'
import PreviewPanel from './PreviewPanel'

const fieldClass =
  'w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 dark:border-slate-700 dark:bg-slate-900 dark:focus:ring-indigo-900'

interface Props {
  sim: SimState
  option: DecisionOption
  onClose: () => void
  onConfirm: (decision: Decision) => void
}

export default function DecisionDialog({ sim, option, onClose, onConfirm }: Props) {
  const openActivities = sim.activities.filter((a) => a.status !== 'terminee')
  const openRisks = sim.risks.filter((r) => !r.triggered)

  const [activityId, setActivityId] = useState(openActivities[0]?.id ?? '')
  const [resourceId, setResourceId] = useState(sim.resources[0]?.id ?? '')
  const [riskId, setRiskId] = useState(openRisks[0]?.id ?? '')
  const [amount, setAmount] = useState(option.defaultAmount ?? 0)

  const draft = useMemo<Decision>(() => {
    const names = {
      activity: sim.activities.find((a) => a.id === activityId)?.name,
      resource: sim.resources.find((r) => r.id === resourceId)?.name,
      risk: sim.risks.find((r) => r.id === riskId)?.title,
    }
    const value = option.needsAmount ? amount : undefined
    return {
      id: 'preview',
      day: sim.currentDay,
      type: option.type,
      label: buildLabel({ type: option.type, amount: value }, names),
      targetActivityId: option.needsActivity ? activityId : undefined,
      targetResourceId: option.needsResource ? resourceId : undefined,
      targetRiskId: option.needsRisk ? riskId : undefined,
      amount: value,
      source: 'manuelle',
    }
  }, [sim, option, activityId, resourceId, riskId, amount])

  const { error, preview } = useMemo(() => {
    const err = validateDecision(sim, draft)
    return { error: err, preview: err ? null : previewDecision(sim, draft) }
  }, [sim, draft])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="max-h-[90vh] w-full max-w-lg overflow-y-auto rounded-2xl bg-white p-6 shadow-xl dark:bg-slate-900">
        <div className="mb-4 flex items-start justify-between gap-4">
          <div>
            <h2 className="text-xl font-bold">{option.title}</h2>
            <p className="mt-1 text-sm text-slate-500">{option.description}</p>
          </div>
          <button onClick={onClose} className="rounded-lg p-1 text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800" aria-label="Fermer">
            <X size={20} />
          </button>
        </div>

        <div className="space-y-4">
          {option.needsActivity && (
            <div>
              <label className="mb-1 block text-sm font-medium">Activité concernée</label>
              <select value={activityId} onChange={(e) => setActivityId(e.target.value)} className={fieldClass}>
                {openActivities.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name} ({Math.round(a.progress)} %)
                  </option>
                ))}
              </select>
            </div>
          )}

          {option.needsResource && (
            <div>
              <label className="mb-1 block text-sm font-medium">Ressource</label>
              <select value={resourceId} onChange={(e) => setResourceId(e.target.value)} className={fieldClass}>
                {sim.resources.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.name}
                    {r.role ? ` — ${r.role}` : ''}
                  </option>
                ))}
              </select>
            </div>
          )}

          {option.needsRisk && (
            <div>
              <label className="mb-1 block text-sm font-medium">Risque à mitiger</label>
              <select value={riskId} onChange={(e) => setRiskId(e.target.value)} className={fieldClass}>
                {openRisks.map((r) => (
                  <option key={r.id} value={r.id}>
                    {r.title} (P{r.probability} × I{r.impact})
                  </option>
                ))}
              </select>
            </div>
          )}

          {option.needsAmount && (
            <div>
              <label className="mb-1 block text-sm font-medium">{option.amountLabel}</label>
              <input
                type="number"
                min={1}
                value={amount}
                onChange={(e) => setAmount(Number(e.target.value))}
                className={fieldClass}
              />
            </div>
          )}

          <div className="rounded-xl bg-amber-50 p-3 text-xs text-amber-800 dark:bg-amber-950/40 dark:text-amber-200">
            <span className="font-semibold">Compromis : </span>
            {option.tradeoff}
          </div>

          {error ? (
            <p className="rounded-xl bg-red-50 px-4 py-2 text-sm text-red-600 dark:bg-red-950 dark:text-red-300">{error}</p>
          ) : (
            preview && <PreviewPanel preview={preview} />
          )}
        </div>

        <div className="mt-6 flex justify-end gap-3">
          <button onClick={onClose} className="rounded-xl px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-100 dark:text-slate-300 dark:hover:bg-slate-800">
            Annuler
          </button>
          <button
            onClick={() => onConfirm({ ...draft, id: `m-${Date.now()}` })}
            disabled={error !== null}
            className="rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-50"
          >
            Appliquer la décision
          </button>
        </div>
      </div>
    </div>
  )
}