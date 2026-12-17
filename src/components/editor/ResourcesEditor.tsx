import { Plus, Trash2 } from 'lucide-react'
import { newId } from '../../lib/customScenarios'
import type { Assignment, Resource, ResourceType } from '../../types/project'
import { addButtonClass, cardClass, fieldClass, labelClass } from './styles'

interface Props {
  resources: Resource[]
  assignments: Assignment[]
  onChange: (resources: Resource[], assignments: Assignment[]) => void
}

export default function ResourcesEditor({ resources, assignments, onChange }: Props) {
  const patch = (id: string, change: Partial<Resource>) =>
    onChange(
      resources.map((r) => (r.id === id ? { ...r, ...change } : r)),
      assignments,
    )

  const add = () =>
    onChange(
      [
        ...resources,
        {
          id: newId('r'),
          name: '',
          type: 'humaine',
          role: '',
          dailyCost: 400,
          capacityPercent: 100,
          skillLevel: 3,
          available: true,
        },
      ],
      assignments,
    )

  const remove = (id: string) =>
    onChange(
      resources.filter((r) => r.id !== id),
      assignments.filter((x) => x.resourceId !== id),
    )

  return (
    <div className="space-y-4">
      {resources.length === 0 && (
        <p className="rounded-xl bg-slate-100 p-4 text-sm text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          Aucune ressource. Ajoute les membres de l'équipe et les équipements du projet.
        </p>
      )}

      {resources.map((r, index) => (
        <div key={r.id} className={cardClass}>
          <div className="mb-4 flex items-center justify-between">
            <span className="text-sm font-bold text-indigo-600">Ressource {index + 1}</span>
            <button
              onClick={() => remove(r.id)}
              className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950"
              aria-label="Supprimer la ressource"
            >
              <Trash2 size={16} />
            </button>
          </div>

          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            <div>
              <label className={labelClass}>Nom</label>
              <input
                value={r.name}
                onChange={(e) => patch(r.id, { name: e.target.value })}
                placeholder="Ex : Camille Roux"
                className={fieldClass}
              />
            </div>
            <div>
              <label className={labelClass}>Rôle</label>
              <input
                value={r.role ?? ''}
                onChange={(e) => patch(r.id, { role: e.target.value })}
                placeholder="Ex : Développeuse"
                className={fieldClass}
              />
            </div>
            <div>
              <label className={labelClass}>Type</label>
              <select
                value={r.type}
                onChange={(e) => patch(r.id, { type: e.target.value as ResourceType })}
                className={fieldClass}
              >
                <option value="humaine">Humaine</option>
                <option value="materielle">Matérielle</option>
              </select>
            </div>
            <div>
              <label className={labelClass}>Coût par jour (€)</label>
              <input
                type="number"
                min={0}
                value={r.dailyCost}
                onChange={(e) => patch(r.id, { dailyCost: Number(e.target.value) })}
                className={fieldClass}
              />
            </div>
            <div>
              <label className={labelClass}>Compétence (1 à 5)</label>
              <select
                value={r.skillLevel}
                onChange={(e) => patch(r.id, { skillLevel: Number(e.target.value) })}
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
              <label className={labelClass}>Capacité (%)</label>
              <input
                type="number"
                min={10}
                max={100}
                step={10}
                value={r.capacityPercent}
                onChange={(e) => patch(r.id, { capacityPercent: Number(e.target.value) })}
                className={fieldClass}
              />
            </div>
          </div>
        </div>
      ))}

      <button onClick={add} className={addButtonClass}>
        <Plus size={16} /> Ajouter une ressource
      </button>
    </div>
  )
}