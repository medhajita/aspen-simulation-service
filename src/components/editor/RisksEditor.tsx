import { Plus, Trash2 } from 'lucide-react'
import { newId } from '../../lib/customScenarios'
import { criticalityLevel, levelBadge, levelLabel } from '../../lib/format'
import type { Risk, RiskCategory } from '../../types/simulation'
import { addButtonClass, cardClass, fieldClass, labelClass } from './styles'

interface Props {
  risks: Risk[]
  onChange: (risks: Risk[]) => void
}

const categories: { value: RiskCategory; label: string }[] = [
  { value: 'technique', label: 'Technique' },
  { value: 'budget', label: 'Budget' },
  { value: 'ressource', label: 'Ressource' },
  { value: 'planning', label: 'Planning' },
  { value: 'qualite', label: 'Qualité' },
]

export default function RisksEditor({ risks, onChange }: Props) {
  const patch = (id: string, change: Partial<Risk>) =>
    onChange(risks.map((r) => (r.id === id ? { ...r, ...change } : r)))

  const add = () =>
    onChange([
      ...risks,
      {
        id: newId('k'),
        title: '',
        description: '',
        category: 'technique',
        probability: 3,
        impact: 3,
        mitigation: '',
        triggered: false,
      },
    ])

  return (
    <div className="space-y-4">
      {risks.length === 0 && (
        <p className="rounded-xl bg-slate-100 p-4 text-sm text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          Aucun risque. Chaque risque pourra se réaliser pendant la simulation : plus sa probabilité est élevée, plus
          il a de chances de survenir.
        </p>
      )}

      {risks.map((r, index) => {
        const score = r.probability * r.impact
        const level = criticalityLevel(score)
        return (
          <div key={r.id} className={cardClass}>
            <div className="mb-4 flex items-center justify-between">
              <span className="flex items-center gap-3">
                <span className="text-sm font-bold text-indigo-600">Risque R{index + 1}</span>
                <span className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${levelBadge[level]}`}>
                  {score} · {levelLabel[level]}
                </span>
              </span>
              <button
                onClick={() => onChange(risks.filter((x) => x.id !== r.id))}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950"
                aria-label="Supprimer le risque"
              >
                <Trash2 size={16} />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-2">
              <div className="sm:col-span-2">
                <label className={labelClass}>Titre</label>
                <input
                  value={r.title}
                  onChange={(e) => patch(r.id, { title: e.target.value })}
                  placeholder="Ex : Départ d'un développeur"
                  className={fieldClass}
                />
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass}>Description</label>
                <input
                  value={r.description}
                  onChange={(e) => patch(r.id, { description: e.target.value })}
                  className={fieldClass}
                />
              </div>
              <div>
                <label className={labelClass}>Catégorie (type d'effet pendant la simulation)</label>
                <select
                  value={r.category}
                  onChange={(e) => patch(r.id, { category: e.target.value as RiskCategory })}
                  className={fieldClass}
                >
                  {categories.map((c) => (
                    <option key={c.value} value={c.value}>
                      {c.label}
                    </option>
                  ))}
                </select>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className={labelClass}>Probabilité (1-5)</label>
                  <select
                    value={r.probability}
                    onChange={(e) => patch(r.id, { probability: Number(e.target.value) })}
                    className={fieldClass}
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className={labelClass}>Impact (1-5)</label>
                  <select
                    value={r.impact}
                    onChange={(e) => patch(r.id, { impact: Number(e.target.value) })}
                    className={fieldClass}
                  >
                    {[1, 2, 3, 4, 5].map((n) => (
                      <option key={n} value={n}>
                        {n}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div className="sm:col-span-2">
                <label className={labelClass}>Mesure préventive</label>
                <input
                  value={r.mitigation ?? ''}
                  onChange={(e) => patch(r.id, { mitigation: e.target.value })}
                  className={fieldClass}
                />
              </div>
            </div>
          </div>
        )
      })}

      <button onClick={add} className={addButtonClass}>
        <Plus size={16} /> Ajouter un risque
      </button>
    </div>
  )
}