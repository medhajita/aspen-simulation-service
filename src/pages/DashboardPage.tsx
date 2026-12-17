import { CartesianGrid, Legend, Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import Contexte, { carte } from '../components/Contexte'
import { euros } from '../lib/commandes'

export default function DashboardPage() {
  return (
    <Contexte titre="Tableau de bord">
      {({ sim, jours }) => {
        const e = sim.state
        const faites = e.taches.filter((t) => t.resteDemiJours === 0).length
        const stats = [
          ['Jour', `${e.jour} / ${e.echeance}`],
          ['Tâches terminées', `${faites} / ${e.taches.length}`],
          ['Coût', euros(e.cout)],
          ['Qualité', `${e.qualite} / 100`],
          ['Satisfaction', `${e.satisfaction} / 100`],
        ]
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
            <section className={carte}>
              <h2 className="mb-3 font-semibold">Qualité et satisfaction</h2>
              <div className="h-72">
                <ResponsiveContainer>
                  <LineChart data={jours.map((j) => ({ jour: j.dayNumber, qualite: j.state.qualite, satisfaction: j.state.satisfaction }))}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="jour" /><YAxis domain={[0, 100]} /><Tooltip /><Legend />
                    <Line type="monotone" dataKey="qualite" name="Qualité" stroke="#4f46e5" strokeWidth={2} />
                    <Line type="monotone" dataKey="satisfaction" name="Satisfaction" stroke="#059669" strokeWidth={2} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            </section>
          </>
        )
      }}
    </Contexte>
  )
}
