import { useQueries, useQuery } from '@tanstack/react-query'
import {
  Bar, BarChart, CartesianGrid, Cell, Legend, Pie, PieChart, PolarAngleAxis, RadialBar, RadialBarChart,
  ResponsiveContainer, Tooltip, XAxis, YAxis,
} from 'recharts'
import Erreur from '../../components/Erreur'
import { carte } from '../../components/ui'
import { messageErreur } from '../../services/api'
import { useNomsEtudiants } from '../../hooks/useNomsEtudiants'
import { classeApi, scenarioApi } from '../../services/backend'

const VIOLET = '#4f46e5'
const VERT = '#059669'
const ORANGE = '#f59e0b'

export default function ClassePage() {
  const vue = useQuery({ queryKey: ['classe'], queryFn: classeApi.vue, refetchInterval: 10000 })
  const simulations = useQuery({ queryKey: ['classe-simulations'], queryFn: classeApi.simulations, refetchInterval: 10000 })
  const { nom } = useNomsEtudiants()
  const scenarios = useQuery({ queryKey: ['scenarios'], queryFn: scenarioApi.lister })
  const stats = useQueries({
    queries: (scenarios.data ?? []).map((s) => ({
      queryKey: ['stats', s.id],
      queryFn: () => scenarioApi.stats(s.id),
      retry: false,
      refetchInterval: 10000,
    })),
  })

  const d = vue.data
  const total = Number(d?.simulations ?? 0)
  const enCours = Number(d?.enCours ?? 0)
  const terminees = Number(d?.terminees ?? 0)
  const avancement = Number(d?.avancementMoyen ?? 0)
  const scoreMoyen = d?.scoreMoyen != null ? Number(d.scoreMoyen) : null

  const repartition = [
    { nom: 'En cours', valeur: enCours, couleur: ORANGE },
    { nom: 'Terminées', valeur: terminees, couleur: VERT },
  ]
  const parScenario = (scenarios.data ?? []).flatMap((s, i) => {
    const st = stats[i]?.data
    if (!st) return []
    return [{
      nom: s.title,
      moyen: st.scoreMoyen ?? 0,
      min: st.scoreMin ?? 0,
      max: st.scoreMax ?? 0,
      simulations: st.simulations ?? 0,
      terminees: st.terminees ?? 0,
    }]
  })

  const cartes: [string, string][] = [
    ['Simulations', String(total)],
    ['En cours', String(enCours)],
    ['Terminées', String(terminees)],
    ['Score moyen', scoreMoyen != null ? `${scoreMoyen} / 100` : '—'],
    ['Avancement moyen', `${avancement} %`],
  ]

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Ma classe</h1>
        <p className="mt-1 text-slate-500">Vue d'ensemble des simulations de tes étudiants (mise à jour automatique).</p>
      </div>
      {vue.isError && <Erreur message={messageErreur(vue.error)} />}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {cartes.map(([l, v]) => <div key={l} className={carte}><p className="text-sm text-slate-500">{l}</p><p className="text-2xl font-bold">{v}</p></div>)}
      </div>

      {total === 0 ? (
        <p className="text-sm text-slate-500">Aucune simulation dans la classe pour l'instant : les graphiques apparaîtront dès qu'un étudiant démarre.</p>
      ) : (
        <div className="grid gap-4 lg:grid-cols-3">
          <section className={carte}>
            <h2 className="mb-2 font-semibold">Répartition des simulations</h2>
            <div className="h-60">
              <ResponsiveContainer>
                <PieChart>
                  <Pie data={repartition} dataKey="valeur" nameKey="nom" innerRadius={50} outerRadius={80} paddingAngle={3} label={({ value }) => value}>
                    {repartition.map((r) => <Cell key={r.nom} fill={r.couleur} />)}
                  </Pie>
                  <Tooltip /><Legend />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className={carte}>
            <h2 className="mb-2 font-semibold">Avancement moyen</h2>
            <div className="h-60">
              <ResponsiveContainer>
                <RadialBarChart innerRadius="65%" outerRadius="95%" data={[{ nom: 'Avancement', valeur: avancement }]} startAngle={90} endAngle={-270}>
                  <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
                  <RadialBar dataKey="valeur" background={{ fill: "rgba(148,163,184,0.25)" }} cornerRadius={10} fill={VIOLET} />
                  <text x="50%" y="50%" textAnchor="middle" dominantBaseline="middle" className="fill-current text-3xl font-bold">{avancement} %</text>
                </RadialBarChart>
              </ResponsiveContainer>
            </div>
          </section>

          <section className={carte}>
            <h2 className="mb-2 font-semibold">Score moyen</h2>
            <div className="h-60">
              {scoreMoyen === null ? (
                <p className="mt-6 text-sm text-slate-500">Aucune simulation terminée pour l'instant.</p>
              ) : (
                <ResponsiveContainer>
                  <RadialBarChart innerRadius="65%" outerRadius="95%" data={[{ nom: 'Score', valeur: scoreMoyen }]} startAngle={90} endAngle={-270}>
                    <PolarAngleAxis type="number" domain={[0, 100]} tick={false} />
                    <RadialBar dataKey="valeur" background={{ fill: "rgba(148,163,184,0.25)" }} cornerRadius={10} fill={VERT} />
                    <text x="50%" y="50%" textAnchor="middle" dominantBaseline="middle" className="fill-current text-3xl font-bold">{scoreMoyen}</text>
                  </RadialBarChart>
                </ResponsiveContainer>
              )}
            </div>
          </section>
        </div>
      )}

      {parScenario.length > 0 && (
        <section className={carte}>
          <h2 className="mb-2 font-semibold">Scores par scénario</h2>
          <div className="h-72">
            <ResponsiveContainer>
              <BarChart data={parScenario}>
                <CartesianGrid strokeDasharray="3 3" opacity={0.3} />
                <XAxis dataKey="nom" /><YAxis domain={[0, 100]} /><Tooltip /><Legend />
                <Bar dataKey="min" name="Minimum" fill={ORANGE} radius={[4, 4, 0, 0]} />
                <Bar dataKey="moyen" name="Moyenne" fill={VIOLET} radius={[4, 4, 0, 0]} />
                <Bar dataKey="max" name="Maximum" fill={VERT} radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
          <ul className="mt-3 space-y-1 text-sm text-slate-500">
            {parScenario.map((s) => <li key={s.nom}>{s.nom} : {s.simulations} simulation(s), {s.terminees} terminée(s)</li>)}
          </ul>
        </section>
      )}
      {simulations.data && simulations.data.length > 0 && (
        <section className={`${carte} overflow-x-auto`}>
          <h2 className="mb-3 font-semibold">Score de chaque étudiant</h2>
          <table className="w-full text-left text-sm">
            <thead className="text-slate-500">
              <tr><th className="py-2">Étudiant</th><th>Scénario</th><th>Avancement</th><th>Délai /40</th><th>Budget /25</th><th>Qualité /20</th><th>Satisf. /15</th><th>Total /100</th></tr>
            </thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {simulations.data.map((s) => (
                <tr key={s.id}>
                  <td className="py-2 font-medium" title={s.studentId}>{nom(s.studentId)}</td>
                  <td>{s.scenarioTitle}</td>
                  <td>{s.status === 'FINISHED' ? 'Terminée' : `Jour ${s.currentDay}`}</td>
                  <td>{s.score?.delai ?? '—'}</td><td>{s.score?.budget ?? '—'}</td><td>{s.score?.qualite ?? '—'}</td><td>{s.score?.satisfaction ?? '—'}</td>
                  <td className="font-bold">{s.score?.total ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </section>
      )}
    </div>
  )
}
