import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Sparkles } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import Erreur from '../components/Erreur'
import { useSimulationCourante } from '../hooks/useSimulationCourante'
import { euros, libelleCommande } from '../lib/commandes'
import { messageErreur } from '../services/api'
import { decisionApi, iaApi, simulationApi } from '../services/backend'
import type { Commande, Proposal } from '../types/backend'

const carte = 'rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900'
const bouton = 'rounded-xl px-3 py-2 text-sm font-medium disabled:opacity-60'
const attendre = (ms: number) => new Promise((r) => setTimeout(r, ms))

export default function DecisionsPage() {
  const { id } = useSimulationCourante()
  const qc = useQueryClient()
  const [erreur, setErreur] = useState<string | null>(null)
  const [proposal, setProposal] = useState<Proposal | null>(null)
  const [texte, setTexte] = useState('')
  const echec = (e: unknown) => setErreur(messageErreur(e))

  const sim = useQuery({ queryKey: ['simulation', id], queryFn: () => simulationApi.lire(id!), enabled: !!id })
  const suggestions = useQuery({
    queryKey: ['suggestions', id, sim.data?.currentDay],
    queryFn: () => decisionApi.suggestions(id!),
    enabled: !!id && sim.data?.state.termine === false,
  })
  const decisions = useQuery({ queryKey: ['decisions', id], queryFn: () => decisionApi.lister(id!), enabled: !!id })

  const proposer = useMutation({
    mutationFn: (c: Commande) => decisionApi.proposer(id!, c),
    onSuccess: (p) => { setErreur(null); setProposal(p) },
    onError: echec,
  })
  const confirmer = useMutation({
    mutationFn: (p: Proposal) => decisionApi.confirmer(p.id),
    onSuccess: () => { setErreur(null); setProposal(null); qc.invalidateQueries({ queryKey: ['decisions', id] }) },
    onError: echec,
  })
  const annuler = useMutation({
    mutationFn: decisionApi.annuler,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['decisions', id] }),
    onError: echec,
  })
  // Texte libre : 202 + jobId, puis on interroge toutes les 2 s.
  const interpreter = useMutation({
    mutationFn: async () => {
      const jobId = await iaApi.soumettre(id!, texte)
      for (let i = 0; i < 90; i++) {
        await attendre(2000)
        const job = await iaApi.lire(jobId)
        if (job.result?.proposal) return job.result.proposal
        if (job.result?.error) throw new Error(job.result.error.message ?? `Erreur ${job.result.error.code ?? ''}`)
      }
      throw new Error("L'IA met trop de temps à répondre.")
    },
    onSuccess: (p) => { setErreur(null); setProposal(p) },
    onError: echec,
  })

  if (!id) {
    return <p className="text-slate-500">Aucune simulation. <Link to="/scenarios" className="font-medium text-indigo-600 hover:underline">Démarre-en une depuis les scénarios.</Link></p>
  }
  if (sim.data?.state.termine) return <p className="text-slate-500">Simulation terminée : plus de décision possible.</p>

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Décisions</h1>
        <p className="mt-1 text-slate-500">Une décision confirmée s'applique le jour suivant. Le backend revalide tout.</p>
      </div>

      <Erreur message={erreur} />

      {proposal && (
        <div className={`${carte} border-indigo-400 dark:border-indigo-500`}>
          <h2 className="font-semibold">Proposition à confirmer</h2>
          <p className="mt-1 text-sm">{libelleCommande(proposal.command)}</p>
          <div className="mt-3 flex gap-2">
            <button onClick={() => confirmer.mutate(proposal)} disabled={confirmer.isPending} className={`${bouton} bg-indigo-600 text-white hover:bg-indigo-700`}>Confirmer</button>
            <button onClick={() => setProposal(null)} className={`${bouton} border border-slate-300 dark:border-slate-700`}>Annuler</button>
          </div>
        </div>
      )}

      <section className={`${carte} space-y-3`}>
        <h2 className="flex items-center gap-2 font-semibold"><Sparkles size={18} /> Texte libre (IA)</h2>
        <textarea value={texte} onChange={(e) => setTexte(e.target.value)} maxLength={500} rows={3}
          placeholder="Ex. : mets Chloé sur les tests"
          className="w-full rounded-xl border border-slate-300 bg-white p-3 text-sm dark:border-slate-700 dark:bg-slate-950" />
        <button onClick={() => interpreter.mutate()} disabled={!texte.trim() || interpreter.isPending} className={`${bouton} bg-indigo-600 text-white hover:bg-indigo-700`}>
          {interpreter.isPending ? 'Interprétation…' : 'Interpréter'}
        </button>
      </section>

      <section className={carte}>
        <h2 className="mb-3 font-semibold">Décisions suggérées</h2>
        {suggestions.isLoading && <p className="text-sm text-slate-500">Chargement…</p>}
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {suggestions.data?.map((s, i) => (
            <li key={i} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span>
                {libelleCommande(s.command)}
                <span className="ml-2 text-slate-500">
                  {s.cout > 0 && `${euros(s.cout)} `}{s.baisseQualite > 0 && `qualité −${s.baisseQualite} `}{s.baisseSatisfaction > 0 && `satisfaction −${s.baisseSatisfaction}`}
                </span>
              </span>
              <button onClick={() => proposer.mutate(s.command)} disabled={proposer.isPending} className={`${bouton} border border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800`}>Choisir</button>
            </li>
          ))}
        </ul>
      </section>

      <section className={carte}>
        <h2 className="mb-3 font-semibold">Décisions confirmées</h2>
        {decisions.data?.length === 0 && <p className="text-sm text-slate-500">Aucune.</p>}
        <ul className="divide-y divide-slate-100 dark:divide-slate-800">
          {decisions.data?.map((d) => (
            <li key={d.id} className="flex items-center justify-between gap-3 py-2 text-sm">
              <span>{libelleCommande(d.command)} <span className="text-slate-500">· jour {d.applyOnDay} · {d.status}</span></span>
              {d.status === 'PENDING' && (
                <button onClick={() => annuler.mutate(d.id)} disabled={annuler.isPending} className={`${bouton} border border-slate-300 dark:border-slate-700`}>Annuler</button>
              )}
            </li>
          ))}
        </ul>
      </section>
    </div>
  )
}
