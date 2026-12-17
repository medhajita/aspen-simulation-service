import Contexte, { carte } from '../components/Contexte'

export default function ActivitiesPage() {
  return (
    <Contexte titre="Activités">
      {({ sim, contenu }) => (
        <section className={`${carte} overflow-x-auto`}>
          <table className="w-full text-left text-sm">
            <thead className="text-slate-500"><tr><th className="pb-2">Tâche</th><th>Rôle requis</th><th>Effort</th><th>Dépend de</th><th>Avancement</th></tr></thead>
            <tbody>
              {sim.state.taches.map((t) => {
                const d = contenu?.taches.find((x) => x.id === t.id)
                const total = (d?.effort ?? 0) * 2
                const pct = total ? Math.round(((total - t.resteDemiJours) / total) * 100) : t.resteDemiJours === 0 ? 100 : 0
                return (
                  <tr key={t.id} className="border-t border-slate-100 dark:border-slate-800">
                    <td className="py-2 font-medium">{t.id} {d?.nom && <span className="font-normal text-slate-500">· {d.nom}</span>}</td>
                    <td>{d?.roleRequis ?? '—'}</td>
                    <td>{d ? `${d.effort} j` : '—'}</td>
                    <td>{d?.dependances.join(', ') || '—'}</td>
                    <td>
                      <div className="flex items-center gap-2">
                        <div className="h-2 w-28 rounded-full bg-slate-200 dark:bg-slate-700"><div className="h-2 rounded-full bg-indigo-600" style={{ width: `${pct}%` }} /></div>
                        {pct}%{t.jourFin > 0 && ` · fin J${t.jourFin}`}
                      </div>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </section>
      )}
    </Contexte>
  )
}
