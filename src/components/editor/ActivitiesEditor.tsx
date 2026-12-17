import { Plus, Trash2 } from 'lucide-react'
import { newId } from '../../lib/customScenarios'
import type { Activity, Assignment, Resource } from '../../types/project'
import { addButtonClass, cardClass, fieldClass, labelClass } from './styles'

interface Props {
  activities: Activity[]
  resources: Resource[]
  assignments: Assignment[]
  onChange: (activities: Activity[], assignments: Assignment[]) => void
}

const chip = (active: boolean) =>
  `rounded-lg border px-2.5 py-1 text-xs font-medium transition-colors ${
    active
      ? 'border-indigo-500 bg-indigo-50 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300'
      : 'border-slate-300 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
  }`

export default function ActivitiesEditor({ activities, resources, assignments, onChange }: Props) {
  const patch = (id: string, change: Partial<Activity>) =>
    onChange(
      activities.map((a) => (a.id === id ? { ...a, ...change } : a)),
      assignments,
    )

  const add = () =>
    onChange(
      [
        ...activities,
        {
          id: newId('a'),
          name: '',
          durationDays: 5,
          plannedCost: 0,
          actualCost: 0,
          progress: 0,
          status: 'a_faire',
          dependencies: [],
          requiredResourceIds: [],
        },
      ],
      assignments,
    )

  const remove = (id: string) =>
    onChange(
      activities
        .filter((a) => a.id !== id)
        .map((a) => ({ ...a, dependencies: a.dependencies.filter((d) => d.activityId !== id) })),
      assignments.filter((x) => x.activityId !== id),
    )

  const toggleDependency = (a: Activity, depId: string) => {
    const exists = a.dependencies.some((d) => d.activityId === depId)
    patch(a.id, {
      dependencies: exists
        ? a.dependencies.filter((d) => d.activityId !== depId)
        : [...a.dependencies, { activityId: depId, type: 'FS' }],
    })
  }

  const setDependencyType = (a: Activity, depId: string, type: 'FS' | 'SS') =>
    patch(a.id, {
      dependencies: a.dependencies.map((d) => (d.activityId === depId ? { ...d, type } : d)),
    })

  const toggleResource = (a: Activity, resourceId: string) => {
    const exists = assignments.some((x) => x.activityId === a.id && x.resourceId === resourceId)
    onChange(
      activities,
      exists
        ? assignments.filter((x) => !(x.activityId === a.id && x.resourceId === resourceId))
        : [
            ...assignments,
            { id: newId('as'), resourceId, activityId: a.id, allocationPercent: 100 },
          ],
    )
  }

  const setAllocation = (a: Activity, resourceId: string, value: number) =>
    onChange(
      activities,
      assignments.map((x) =>
        x.activityId === a.id && x.resourceId === resourceId ? { ...x, allocationPercent: value } : x,
      ),
    )

  return (
    <div className="space-y-4">
      {activities.length === 0 && (
        <p className="rounded-xl bg-slate-100 p-4 text-sm text-slate-600 dark:bg-slate-800 dark:text-slate-300">
          Aucune activité pour l'instant. Ajoute les tâches du projet, puis indique leurs dépendances et leurs
          ressources.
        </p>
      )}

      {activities.map((a, index) => {
        const others = activities.filter((o) => o.id !== a.id)
        return (
          <div key={a.id} className={cardClass}>
            <div className="mb-4 flex items-center justify-between">
              <span className="text-sm font-bold text-indigo-600">Activité {index + 1}</span>
              <button
                onClick={() => remove(a.id)}
                className="rounded-lg p-1.5 text-slate-400 hover:bg-red-50 hover:text-red-600 dark:hover:bg-red-950"
                aria-label="Supprimer l'activité"
              >
                <Trash2 size={16} />
              </button>
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <div className="sm:col-span-3">
                <label className={labelClass}>Nom</label>
                <input
                  value={a.name}
                  onChange={(e) => patch(a.id, { name: e.target.value })}
                  placeholder="Ex : Développement backend"
                  className={fieldClass}
                />
              </div>
              <div>
                <label className={labelClass}>Durée (jours)</label>
                <input
                  type="number"
                  min={1}
                  value={a.durationDays}
                  onChange={(e) => patch(a.id, { durationDays: Number(e.target.value) })}
                  className={fieldClass}
                />
              </div>
              <div>
                <label className={labelClass}>Coût prévu (€)</label>
                <input
                  type="number"
                  min={0}
                  value={a.plannedCost}
                  onChange={(e) => patch(a.id, { plannedCost: Number(e.target.value) })}
                  className={fieldClass}
                />
              </div>
            </div>

            <div className="mt-4">
              <p className={labelClass}>Dépend de (l'activité attend la fin ou le début des activités choisies)</p>
              {others.length === 0 ? (
                <p className="text-xs text-slate-400">Ajoute d'autres activités pour créer des dépendances.</p>
              ) : (
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-2">
                    {others.map((o) => (
                      <button
                        key={o.id}
                        onClick={() => toggleDependency(a, o.id)}
                        className={chip(a.dependencies.some((d) => d.activityId === o.id))}
                      >
                        {o.name.trim() || 'Sans nom'}
                      </button>
                    ))}
                  </div>
                  {a.dependencies.map((dep) => {
                    const target = activities.find((o) => o.id === dep.activityId)
                    return (
                      <div key={dep.activityId} className="flex items-center gap-2 text-xs text-slate-500">
                        <span>« {target?.name.trim() || 'Sans nom'} » :</span>
                        <select
                          value={dep.type}
                          onChange={(e) => setDependencyType(a, dep.activityId, e.target.value as 'FS' | 'SS')}
                          className="rounded-lg border border-slate-300 bg-white px-2 py-1 dark:border-slate-700 dark:bg-slate-900"
                        >
                          <option value="FS">Fin → Début (FS)</option>
                          <option value="SS">Début → Début (SS)</option>
                        </select>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            <div className="mt-4">
              <p className={labelClass}>Ressources affectées</p>
              {resources.length === 0 ? (
                <p className="text-xs text-slate-400">Crée d'abord des ressources dans l'onglet « Ressources ».</p>
              ) : (
                <div className="space-y-2">
                  <div className="flex flex-wrap gap-2">
                    {resources.map((r) => (
                      <button
                        key={r.id}
                        onClick={() => toggleResource(a, r.id)}
                        className={chip(assignments.some((x) => x.activityId === a.id && x.resourceId === r.id))}
                      >
                        {r.name.trim() || 'Sans nom'}
                      </button>
                    ))}
                  </div>
                  {assignments
                    .filter((x) => x.activityId === a.id)
                    .map((x) => {
                      const resource = resources.find((r) => r.id === x.resourceId)
                      return (
                        <div key={x.id} className="flex items-center gap-2 text-xs text-slate-500">
                          <span className="w-40 truncate">{resource?.name.trim() || 'Sans nom'}</span>
                          <input
                            type="number"
                            min={10}
                            max={200}
                            step={10}
                            value={x.allocationPercent}
                            onChange={(e) => setAllocation(a, x.resourceId, Number(e.target.value))}
                            className="w-20 rounded-lg border border-slate-300 bg-white px-2 py-1 dark:border-slate-700 dark:bg-slate-900"
                          />
                          <span>% de son temps</span>
                        </div>
                      )
                    })}
                </div>
              )}
            </div>
          </div>
        )
      })}

      <button onClick={add} className={addButtonClass}>
        <Plus size={16} /> Ajouter une activité
      </button>
    </div>
  )
}