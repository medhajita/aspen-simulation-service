import Contexte, { carte } from '../components/Contexte'

const LIBELLES: Record<string, string> = {
  ABSENCE: 'Absence', RETARD: 'Retard sur une tâche', SURCOUT: 'Surcoût',
}

export default function RisksPage() {
  return (
    <Contexte titre="Risques">
      {({ sim, jours }) => {
        const survenus = jours.flatMap((j) => j.state.evenements.map((e) => ({ jour: j.dayNumber, ...e })))
        const fatigues = sim.state.personnes.filter((p) => p.fatigue >= 2)
        return (
          <>
            <p className="text-sm text-slate-500">Les aléas sont cachés jusqu'à leur arrivée : seuls ceux déjà survenus apparaissent ici.</p>
            <section className={carte}>
              <h2 className="mb-3 font-semibold">Aléas survenus</h2>
              {survenus.length === 0 ? <p className="text-sm text-slate-500">Aucun pour l'instant.</p> : (
                <ul className="divide-y divide-slate-100 text-sm dark:divide-slate-800">
                  {survenus.map((e, i) => (
                    <li key={i} className="py-2">J{e.jour} · <strong>{LIBELLES[e.type] ?? e.type}</strong>{e.cible ? ` (${e.cible})` : ''} · valeur {e.valeur}</li>
                  ))}
                </ul>
              )}
            </section>
            <section className={carte}>
              <h2 className="mb-3 font-semibold">Fatigue à surveiller</h2>
              {fatigues.length === 0 ? <p className="text-sm text-slate-500">Personne n'est proche du seuil (3 = 50 % de risque d'absence).</p> : (
                <ul className="list-disc pl-5 text-sm">{fatigues.map((p) => <li key={p.id}>{p.id} : fatigue {p.fatigue}</li>)}</ul>
              )}
            </section>
          </>
        )
      }}
    </Contexte>
  )
}
