import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { FastForward, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import Erreur from '../components/Erreur'
import { useSimulationCourante } from '../hooks/useSimulationCourante'
import { euros } from '../lib/commandes'
import { messageErreur } from '../services/api'
import { simulationApi } from '../services/backend'

const carte = 'rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900'

export default function SimulationPage() {
  const { id } = useSimulationCourante()
  const qc = useQueryClient()
  const [erreur, setErreur] = useState<string | null>(null)
  const [rejeu, setRejeu] = useState<string | null>(null)

  const sim = useQuery({ queryKey: ['simulation', id], queryFn: () => simulationApi.lire(id!), enabled: !!id })
  const avancer = useMutation({
    mutationFn: () => simulationApi.avancer(id!, sim.data!.stateVersion),
    onSuccess: (s) => { setErreur(null); qc.setQueryData(['simulation', id], s); qc.invalidateQueries({ queryKey: ['decisions', id] }) },
    onError: (e) => setErreur(messageErreur(e)),
  })
  const rejouer = useMutation({
    mutationFn: () => simulationApi.rejouer(id!),
    onSuccess: (r) => setRejeu(r.identique ? `Rejeu identique sur ${r.joursVerifies} jours.` : 'Rejeu différent !'),
    onError: (e) => setErreur(messageErreur(e)),
  })

  if (!id) {
    return <p className="text-slate-500">Aucune simulation. <Link to="/scenarios" className="font-medium text-indigo-600 hover:underline">Démarre-en une depuis les scénarios.</Link></p>
  }
  if (sim.isError) return <Erreur message={messageErreur(sim.error)} />
  if (!sim.data) return <div className="h-40 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />

  const e = sim.data.state
  const stats = [
    { label: 'Jour', valeur: `${e.jour} / ${e.echeance}` },
    { label: 'Coût cumulé', valeur: euros(e.cout) },
    { label: 'Qualité', valeur: `${e.qualite} / 100` },
    { label: 'Satisfaction', valeur: `${e.satisfaction} / 100` },
  ]

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Simulation</h1>
          <p className="mt-1 text-sm text-slate-500">Moteur {sim.data.engineVersion} · {sim.data.status}</p>
        </div>
        <div className="flex gap-2">
          {!e.termine && (
            <button onClick={() => avancer.mutate()} disabled={avancer.isPending}
              className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60">
              <FastForward size={16} /> Passer au jour suivant
            </button>
          )}
          <button onClick={() => rejouer.mutate()} disabled={rejouer.isPending}
            className="flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2.5 text-sm font-medium hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800">
            <ShieldCheck size={16} /> Rejouer
          </button>
        </div>
      </div>

      <Erreur message={erreur} />
      {rejeu && <p className="rounded-xl bg-emerald-50 px-4 py-2 text-sm text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">{rejeu}</p>}

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {stats.map((s) => (
          <div key={s.label} className={carte}><p className="text-sm text-slate-500">{s.label}</p><p className="mt-1 text-2xl font-bold">{s.valeur}</p></div>
        ))}
      </div>

      {e.termine && e.score && (
        <div className={carte}>
          <h2 className="mb-3 font-semibold">Score final : {e.score.total} / 100</h2>
          <p className="text-sm text-slate-500">
            Délai {e.score.delai}/40 · Budget {e.score.budget}/25 · Qualité {e.score.qualite}/20 · Satisfaction {e.score.satisfaction}/15
          </p>
        </div>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <section className={carte}>
          <h2 className="mb-3 font-semibold">Tâches</h2>
          <table className="w-full text-sm"><tbody>
            {e.taches.map((t) => (
              <tr key={t.id} className="border-t border-slate-100 dark:border-slate-800">
                <td className="py-2 font-medium">{t.id}</td>
                <td>{t.resteDemiJours === 0 ? `Terminée (jour ${t.jourFin})` : `${t.resteDemiJours / 2} j restants`}</td>
                <td className="text-slate-500">{t.pasAvantJour > e.jour + 1 ? `pas avant J${t.pasAvantJour}` : ''}</td>
              </tr>
            ))}
          </tbody></table>
        </section>
        <section className={carte}>
          <h2 className="mb-3 font-semibold">Équipe</h2>
          <table className="w-full text-sm"><tbody>
            {e.personnes.map((p) => (
              <tr key={p.id} className="border-t border-slate-100 dark:border-slate-800">
                <td className="py-2 font-medium">{p.id}</td>
                <td>{p.tacheId ? `→ ${p.tacheId}` : 'libre'}</td>
                <td className="text-slate-500">{p.absentJusquAuJour > e.jour ? `absent jusqu'à J${p.absentJusquAuJour}` : ''}</td>
              </tr>
            ))}
          </tbody></table>
        </section>
      </div>

      {e.evenements.length > 0 && (
        <section className={carte}>
          <h2 className="mb-3 font-semibold">Événements du jour {e.jour}</h2>
          <ul className="list-disc pl-5 text-sm">
            {e.evenements.map((ev, i) => <li key={i}>{ev.type}{ev.cible ? ` (${ev.cible})` : ''} : {ev.valeur}</li>)}
          </ul>
        </section>
      )}
    </div>
  )
}
