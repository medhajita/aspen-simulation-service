import { CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import Contexte from '../../components/Contexte'
import { carte } from '../../components/ui'
import { euros } from '../../lib/commandes'

export default function TableauDeBordPage() {
  return (
    <Contexte titre="Tableau de bord">
      {({ sim, contenu, jours }) => {
        const e = sim.state
        const budget = contenu?.metadonnees.budget
        const faites = e.taches.filter((t) => t.resteDemiJours === 0).length
        const stats: [string, string][] = [
          ['Jour', `${e.jour} / ${e.echeance}`],
          ['Tâches terminées', `${faites} / ${e.taches.length}`],
          ['Coût', euros(e.cout)],
          ['Qualité', `${e.qualite} / 100`],
          ['Satisfaction', `${e.satisfaction} / 100`],
        ]
        const survenus = jours.flatMap((j) => j.state.evenements.map((ev) => ({ jour: j.dayNumber, ...ev })))
        return (
          <>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              {stats.map(([l, v]) => <div key={l} className={carte}><p className="text-sm text-slate-500">{l}</p><p className="text-xl font-bold">{v}</p></div>)}
            </div>
            {e.score && (
              <section className={carte}>
                <h2 className="font-semibold">Score final : {e.score.total} / 100</h2>
                <p className="mt-1 text-sm text-slate-500">Délai {e.score.delai}/40 · Budget {e.score.budget}/25 · Qualité {e.score.qualite}/20 · Satisfaction {e.score.satisfaction}/15</p>
              </section>
            )}
            <div className="grid gap-4 lg:grid-cols-2">
              <section className={carte}>
                <h2 className="mb-3 font-semibold">Coût cumulé</h2>
                <div className="h-64"><ResponsiveContainer><LineChart data={jours.map((j) => ({ jour: j.dayNumber, cout: j.state.cout }))}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.3} /><XAxis dataKey="jour" /><YAxis /><Tooltip />
                  {budget !== undefined && <ReferenceLine y={budget} stroke="#dc2626" strokeDasharray="4 4" label="Budget" />}
                  <Line type="monotone" dataKey="cout" name="Coût (€)" stroke="#4f46e5" strokeWidth={2} />
                </LineChart></ResponsiveContainer></div>
              </section>
              <section className={carte}>
                <h2 className="mb-3 font-semibold">Qualité et satisfaction</h2>
                <div className="h-64"><ResponsiveContainer><LineChart data={jours.map((j) => ({ jour: j.dayNumber, qualite: j.state.qualite, satisfaction: j.state.satisfaction }))}>
                  <CartesianGrid strokeDasharray="3 3" opacity={0.3} /><XAxis dataKey="jour" /><YAxis domain={[0, 100]} /><Tooltip /><Legend />
                  <Line type="monotone" dataKey="qualite" name="Qualité" stroke="#4f46e5" strokeWidth={2} />
                  <Line type="monotone" dataKey="satisfaction" name="Satisfaction" stroke="#059669" strokeWidth={2} />
                </LineChart></ResponsiveContainer></div>
              </section>
            </div>
            <section className={carte}>
              <h2 className="mb-3 font-semibold">Imprévus survenus</h2>
              {survenus.length === 0 ? <p className="text-sm text-slate-500">Aucun pour l'instant.</p> : (
                <ul className="list-disc pl-5 text-sm">{survenus.map((ev, i) => <li key={i}>J{ev.jour} · {ev.type}{ev.cible ? ` (${ev.cible})` : ''} · {ev.valeur}</li>)}</ul>
              )}
            </section>
          </>
        )
      }}
    </Contexte>
  )
}
