import { useMutation, useQueryClient } from '@tanstack/react-query'
import { FastForward, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import Contexte from '../../components/Contexte'
import DecisionsPanel from '../../components/DecisionsPanel'
import Erreur from '../../components/Erreur'
import { btnPrimaire, btnSecondaire, carte } from '../../components/ui'
import { euros } from '../../lib/commandes'
import { messageErreur } from '../../services/api'
import { simulationApi } from '../../services/backend'

export default function SimulationPage() {
  const qc = useQueryClient()
  const [erreur, setErreur] = useState<string | null>(null)
  const [rejeu, setRejeu] = useState<string | null>(null)

  const avancer = useMutation({
    mutationFn: (p: { id: string; version: number }) => simulationApi.avancer(p.id, p.version),
    onSuccess: (s) => {
      setErreur(null)
      qc.setQueryData(['simulation', s.id], s)
      qc.invalidateQueries({ queryKey: ['decisions', s.id] })
    },
    onError: (e) => setErreur(messageErreur(e)),
  })
  const rejouer = useMutation({
    mutationFn: simulationApi.rejouer,
    onSuccess: (r) => setRejeu(r.identique ? `Rejeu identique sur ${r.joursVerifies} jours : le résultat est reproductible.` : 'Rejeu différent !'),
    onError: (e) => setErreur(messageErreur(e)),
  })

  return (
    <Contexte titre="Ma simulation">
      {({ sim, contenu }) => {
        const e = sim.state
        const duree = e.echeance
        const pct = Math.min(100, Math.round((e.jour / duree) * 100))
        const budget = contenu?.metadonnees.budget
        const nomTache = (id: string | null) => (id ? contenu?.taches.find((t) => t.id === id)?.nom || id : null)
        const infoPersonne = (id: string) => contenu?.personnes.find((p) => p.id === id)

        return (
          <>
            <p className="-mt-4 text-slate-500">{contenu?.metadonnees.titre} — {contenu?.metadonnees.objectif}</p>

            <section className={`${carte} space-y-3`}>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <p className="text-sm text-slate-500">Jour</p>
                  <p className="text-3xl font-bold">{e.jour} <span className="text-lg font-normal text-slate-500">/ {duree}</span></p>
                </div>
                <div className="flex gap-2">
                  <button onClick={() => rejouer.mutate(sim.id)} disabled={rejouer.isPending} className={`${btnSecondaire} flex items-center gap-2`}>
                    <ShieldCheck size={16} /> Vérifier le rejeu
                  </button>
                  {!e.termine && (
                    <button onClick={() => avancer.mutate({ id: sim.id, version: sim.stateVersion })} disabled={avancer.isPending} className={`${btnPrimaire} flex items-center gap-2`}>
                      <FastForward size={16} /> Passer au jour suivant
                    </button>
                  )}
                </div>
              </div>
              <div className="h-2 rounded-full bg-slate-200 dark:bg-slate-700"><div className="h-2 rounded-full bg-indigo-600 transition-all" style={{ width: `${pct}%` }} /></div>
            </section>

            <Erreur message={erreur} />
            {rejeu && <p className="rounded-xl bg-emerald-50 px-4 py-2 text-sm text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300">{rejeu}</p>}

            <div className="grid gap-4 sm:grid-cols-3">
              <div className={carte}><p className="text-sm text-slate-500">Coût / budget</p><p className={`text-xl font-bold ${budget !== undefined && e.cout > budget ? 'text-red-600' : ''}`}>{euros(e.cout)}{budget !== undefined && <span className="text-sm font-normal text-slate-500"> / {euros(budget)}</span>}</p></div>
              <div className={carte}><p className="text-sm text-slate-500">Qualité</p><p className="text-xl font-bold">{e.qualite} / 100</p></div>
              <div className={carte}><p className="text-sm text-slate-500">Satisfaction client</p><p className="text-xl font-bold">{e.satisfaction} / 100</p></div>
            </div>

            {e.termine && e.score ? (
              <section className={`${carte} border-emerald-400`}>
                <h2 className="text-xl font-bold">Simulation terminée — score {e.score.total} / 100</h2>
                <p className="mt-1 text-sm text-slate-500">Délai {e.score.delai}/40 · Budget {e.score.budget}/25 · Qualité {e.score.qualite}/20 · Satisfaction {e.score.satisfaction}/15</p>
              </section>
            ) : (
              <DecisionsPanel sim={sim} contenu={contenu} />
            )}

            {e.evenements.length > 0 && (
              <section className={`${carte} border-amber-400`}>
                <h2 className="mb-2 font-semibold">Imprévus du jour {e.jour}</h2>
                <ul className="list-disc pl-5 text-sm">
                  {e.evenements.map((ev, i) => (
                    <li key={i}>
                      {ev.type === 'ABSENCE' && `${infoPersonne(ev.cible ?? '')?.nom ?? ev.cible} est absent(e) ${ev.valeur} jour(s)`}
                      {ev.type === 'RETARD' && `Retard de ${ev.valeur} jour(s) sur « ${nomTache(ev.cible)} »`}
                      {ev.type === 'SURCOUT' && `Surcoût imprévu de ${euros(ev.valeur)}`}
                      {!['ABSENCE', 'RETARD', 'SURCOUT'].includes(ev.type) && `${ev.type} : ${ev.valeur}`}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            <div className="grid gap-4 lg:grid-cols-2">
              <section className={carte}>
                <h2 className="mb-3 font-semibold">Tâches</h2>
                <ul className="space-y-3">
                  {e.taches.map((t) => {
                    const d = contenu?.taches.find((x) => x.id === t.id)
                    const total = (d?.effort ?? 0) * 2
                    const fait = total ? Math.round(((total - t.resteDemiJours) / total) * 100) : t.resteDemiJours === 0 ? 100 : 0
                    const equipe = e.personnes.filter((p) => p.tacheId === t.id).map((p) => infoPersonne(p.id)?.nom || p.id)
                    return (
                      <li key={t.id} className="text-sm">
                        <div className="flex justify-between"><span className="font-medium">{d?.nom || t.id}</span><span className="text-slate-500">{t.resteDemiJours === 0 ? `Terminée (J${t.jourFin})` : `${t.resteDemiJours / 2} j restants`}</span></div>
                        <div className="my-1 h-2 rounded-full bg-slate-200 dark:bg-slate-700"><div className={`h-2 rounded-full ${fait === 100 ? 'bg-emerald-500' : 'bg-indigo-600'}`} style={{ width: `${fait}%` }} /></div>
                        <p className="text-xs text-slate-500">
                          {d && `Rôle : ${d.roleRequis}`}{d && d.dependances.length > 0 && ` · après ${d.dependances.join(', ')}`}{equipe.length > 0 && ` · ${equipe.join(', ')}`}
                        </p>
                      </li>
                    )
                  })}
                </ul>
              </section>
              <section className={carte}>
                <h2 className="mb-3 font-semibold">Équipe</h2>
                <ul className="space-y-2 text-sm">
                  {e.personnes.map((p) => {
                    const info = infoPersonne(p.id)
                    const absent = p.absentJusquAuJour > e.jour
                    return (
                      <li key={p.id} className="flex items-center justify-between rounded-xl bg-slate-50 px-3 py-2 dark:bg-slate-950">
                        <span><span className="font-medium">{info?.nom || p.id}</span> <span className="text-slate-500">{info?.role}</span></span>
                        <span className="text-xs text-slate-500">
                          {absent ? `absent jusqu'à J${p.absentJusquAuJour}` : p.tacheId ? `→ ${nomTache(p.tacheId)}` : 'libre'}
                          {p.fatigue > 0 && ` · fatigue ${p.fatigue}/3`}
                        </span>
                      </li>
                    )
                  })}
                </ul>
                {e.renforts.length > 0 && <p className="mt-3 text-xs text-slate-500">Renforts : {e.renforts.map((r) => `${nomTache(r.tacheId)} (jusqu'à J${r.dernierJour})`).join(', ')}</p>}
              </section>
            </div>
          </>
        )
      }}
    </Contexte>
  )
}
