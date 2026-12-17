import Contexte, { carte } from '../components/Contexte'
import { euros } from '../lib/commandes'

export default function ResourcesPage() {
  return (
    <Contexte titre="Ressources">
      {({ sim, contenu }) => (
        <>
          <section className={`${carte} overflow-x-auto`}>
            <table className="w-full text-left text-sm">
              <thead className="text-slate-500"><tr><th className="pb-2">Personne</th><th>Rôle</th><th>Coût / jour</th><th>Affectation</th><th>Fatigue</th><th>Disponibilité</th></tr></thead>
              <tbody>
                {sim.state.personnes.map((p) => {
                  const d = contenu?.personnes.find((x) => x.id === p.id)
                  const absent = p.absentJusquAuJour > sim.state.jour
                  return (
                    <tr key={p.id} className="border-t border-slate-100 dark:border-slate-800">
                      <td className="py-2 font-medium">{d?.nom ?? p.id}</td>
                      <td>{d?.role ?? '—'}</td>
                      <td>{d ? euros(d.coutParJour) : '—'}</td>
                      <td>{p.tacheId ?? 'libre'}</td>
                      <td>{p.fatigue}{p.fatigue >= 3 && ' ⚠'}</td>
                      <td>{absent ? `absent jusqu'à J${p.absentJusquAuJour}` : 'disponible'}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </section>
          <section className={carte}>
            <h2 className="mb-2 font-semibold">Renforts externes</h2>
            {sim.state.renforts.length === 0 ? <p className="text-sm text-slate-500">Aucun renfort actif.</p> : (
              <ul className="list-disc pl-5 text-sm">{sim.state.renforts.map((r, i) => <li key={i}>Tâche {r.tacheId}, jusqu'au jour {r.dernierJour}</li>)}</ul>
            )}
          </section>
        </>
      )}
    </Contexte>
  )
}
