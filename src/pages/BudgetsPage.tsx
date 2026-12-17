import { CartesianGrid, Legend, Line, LineChart, ReferenceLine, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import Contexte, { carte } from '../components/Contexte'
import { euros } from '../lib/commandes'

export default function BudgetsPage() {
  return (
    <Contexte titre="Budgets">
      {({ sim, contenu, jours }) => {
        const budget = contenu?.metadonnees.budget
        const reste = budget !== undefined ? budget - sim.state.cout : null
        return (
          <>
            <div className="grid gap-4 sm:grid-cols-3">
              <div className={carte}><p className="text-sm text-slate-500">Budget</p><p className="text-2xl font-bold">{budget !== undefined ? euros(budget) : '—'}</p></div>
              <div className={carte}><p className="text-sm text-slate-500">Dépensé</p><p className="text-2xl font-bold">{euros(sim.state.cout)}</p></div>
              <div className={carte}><p className="text-sm text-slate-500">Reste</p><p className={`text-2xl font-bold ${reste !== null && reste < 0 ? 'text-red-600' : ''}`}>{reste !== null ? euros(reste) : '—'}</p></div>
            </div>
            <section className={carte}>
              <h2 className="mb-3 font-semibold">Coût cumulé par jour</h2>
              <div className="h-72">
                <ResponsiveContainer>
                  <LineChart data={jours.map((j) => ({ jour: j.dayNumber, cout: j.state.cout }))}>
                    <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                    <XAxis dataKey="jour" /><YAxis /><Tooltip /><Legend />
                    {budget !== undefined && <ReferenceLine y={budget} stroke="#dc2626" strokeDasharray="4 4" label="Budget" />}
                    <Line type="monotone" dataKey="cout" name="Coût (€)" stroke="#4f46e5" strokeWidth={2} />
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
