import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { CheckCircle2, Sparkles, XCircle } from 'lucide-react'
import { useState } from 'react'
import { decisionApi, iaApi } from '../services/backend'
import { messageErreur } from '../services/api'
import { decrire, euros, FAMILLES } from '../lib/commandes'
import type { Commande, ContenuScenario, Proposal, Simulation } from '../types/backend'
import Erreur from './Erreur'
import { btnPrimaire, btnSecondaire, carte } from './ui'

const memeCommande = (a: Commande, b: Commande) => {
  const cles = new Set([...Object.keys(a), ...Object.keys(b)])
  return [...cles].every((k) => String(a[k]) === String(b[k]))
}

const attendre = (ms: number) => new Promise((r) => setTimeout(r, ms))

/** Décisions proposées à l'étudiant : suggestions du moteur, texte libre (IA), décisions déjà prises. */
export default function DecisionsPanel({ sim, contenu }: { sim: Simulation; contenu?: ContenuScenario }) {
  const qc = useQueryClient()
  const [erreur, setErreur] = useState<string | null>(null)
  const [proposal, setProposal] = useState<Proposal | null>(null)
  const [texte, setTexte] = useState('')
  const echec = (e: unknown) => setErreur(messageErreur(e))

  const suggestions = useQuery({
    queryKey: ['suggestions', sim.id, sim.currentDay],
    queryFn: () => decisionApi.suggestions(sim.id),
  })
  const decisions = useQuery({ queryKey: ['decisions', sim.id], queryFn: () => decisionApi.lister(sim.id) })
  const prevues = decisions.data?.filter((d) => d.status === 'PENDING') ?? []

  const proposer = useMutation({
    mutationFn: (c: Commande) => decisionApi.proposer(sim.id, c),
    onSuccess: (p) => { setErreur(null); setProposal(p) },
    onError: echec,
  })
  const confirmer = useMutation({
    mutationFn: (p: Proposal) => decisionApi.confirmer(p.id),
    onSuccess: () => { setErreur(null); setProposal(null); qc.invalidateQueries({ queryKey: ['decisions', sim.id] }) },
    onError: echec,
  })
  const annuler = useMutation({
    mutationFn: decisionApi.annuler,
    onSuccess: () => qc.invalidateQueries({ queryKey: ['decisions', sim.id] }),
    onError: echec,
  })
  // Texte libre : 202 + jobId, puis on interroge toutes les 2 s (CLAUDE.md §6).
  const interpreter = useMutation({
    mutationFn: async () => {
      const jobId = await iaApi.soumettre(sim.id, texte)
      for (let i = 0; i < 90; i++) {
        await attendre(2000)
        const job = await iaApi.lire(jobId)
        if (job.result?.proposal) return job.result.proposal
        if (job.result?.error) throw new Error(job.result.error.message ?? `Erreur ${job.result.error.code ?? ''}`)
      }
      throw new Error("L'IA met trop de temps à répondre.")
    },
    onSuccess: (p) => { setErreur(null); setTexte(''); setProposal(p) },
    onError: echec,
  })

  return (
    <section className={`${carte} space-y-5`}>
      <div>
        <h2 className="text-xl font-bold">Décisions pour demain</h2>
        <p className="text-sm text-slate-500">
          Choisis une décision proposée ou décris-la avec tes mots. Une décision confirmée s'applique le jour suivant.
        </p>
      </div>

      <Erreur message={erreur} />

      {proposal && (
        <div className="sticky top-2 z-10 rounded-xl border-2 border-indigo-400 bg-indigo-50 p-4 shadow-lg dark:border-indigo-500 dark:bg-indigo-950">
          <p className="text-xs font-semibold uppercase text-indigo-600 dark:text-indigo-300">À confirmer</p>
          <p className="mt-1 font-medium">{decrire(proposal.command, contenu)}</p>
          {proposal.source === 'FREE_TEXT' && proposal.originalText && (
            <p className="mt-1 text-xs text-slate-500">Compris à partir de : « {proposal.originalText} »</p>
          )}
          <div className="mt-3 flex gap-2">
            <button onClick={() => confirmer.mutate(proposal)} disabled={confirmer.isPending} className={`${btnPrimaire} flex items-center gap-2`}>
              <CheckCircle2 size={16} /> Confirmer
            </button>
            <button onClick={() => setProposal(null)} className={`${btnSecondaire} flex items-center gap-2`}><XCircle size={16} /> Annuler</button>
          </div>
        </div>
      )}

      {prevues.length > 0 && (
        <div>
          <h3 className="mb-2 text-sm font-semibold">Déjà décidé (appliqué au jour {prevues[0].applyOnDay})</h3>
          <ul className="space-y-2">
            {prevues.map((d) => (
              <li key={d.id} className="flex items-center justify-between gap-3 rounded-xl bg-emerald-50 px-3 py-2 text-sm dark:bg-emerald-950">
                <span>{decrire(d.command, contenu)}</span>
                <button onClick={() => annuler.mutate(d.id)} disabled={annuler.isPending} className="text-xs font-medium text-red-600 hover:underline">Annuler</button>
              </li>
            ))}
          </ul>
        </div>
      )}

      <div className="rounded-xl bg-slate-50 p-4 dark:bg-slate-950">
        <h3 className="mb-2 flex items-center gap-2 text-sm font-semibold"><Sparkles size={16} /> Décrire une décision avec mes mots</h3>
        <div className="flex gap-2">
          <input value={texte} onChange={(e) => setTexte(e.target.value)} maxLength={500}
            onKeyDown={(e) => { if (e.key === 'Enter' && texte.trim() && !interpreter.isPending) interpreter.mutate() }}
            placeholder="Ex. : mets Chloé sur la documentation"
            className="flex-1 rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm dark:border-slate-700 dark:bg-slate-900" />
          <button onClick={() => interpreter.mutate()} disabled={!texte.trim() || interpreter.isPending} className={btnPrimaire}>
            {interpreter.isPending ? 'Analyse…' : 'Envoyer'}
          </button>
        </div>
        <p className="mt-1 text-xs text-slate-500">L'IA traduit ton texte en décision. Tu confirmes toujours avant que ce soit appliqué.</p>
      </div>

      <div className="space-y-4">
        <h3 className="text-sm font-semibold">Décisions proposées</h3>
        {suggestions.isLoading && <p className="text-sm text-slate-500">Chargement…</p>}
        {suggestions.isError && <Erreur message={messageErreur(suggestions.error)} />}
        {FAMILLES.map((f) => {
          const liste = suggestions.data?.filter((s) => s.command.type === f.type) ?? []
          if (liste.length === 0) return null
          return (
            <div key={f.type}>
              <p className="text-sm font-medium">{f.titre}</p>
              <p className="mb-2 text-xs text-slate-500">{f.explication}</p>
              <ul className="grid gap-2 sm:grid-cols-2">
                {liste.map((s, i) => {
                  const choisie = !!proposal && memeCommande(proposal.command, s.command)
                  const decidee = prevues.some((d) => memeCommande(d.command, s.command))
                  const style = decidee
                    ? 'border-emerald-500 bg-emerald-50 dark:bg-emerald-950'
                    : choisie
                      ? 'border-indigo-500 bg-indigo-50 ring-2 ring-indigo-300 dark:bg-indigo-950 dark:ring-indigo-700'
                      : 'border-slate-200 hover:border-indigo-400 hover:bg-indigo-50 dark:border-slate-700 dark:hover:bg-indigo-950'
                  return (
                  <li key={i}>
                    <button onClick={() => proposer.mutate(s.command)} disabled={proposer.isPending} aria-pressed={choisie || decidee}
                      className={`flex h-full w-full flex-col items-start gap-1 rounded-xl border p-3 text-left text-sm transition-colors ${style}`}>
                      <span className="flex w-full items-start justify-between gap-2">
                        <span className="font-medium">{decrire(s.command, contenu)}</span>
                        {(choisie || decidee) && (
                          <span className={`flex shrink-0 items-center gap-1 rounded-full px-2 py-0.5 text-xs font-semibold text-white ${decidee ? 'bg-emerald-600' : 'bg-indigo-600'}`}>
                            <CheckCircle2 size={12} /> {decidee ? 'Décidée' : 'Sélectionnée'}
                          </span>
                        )}
                      </span>
                      <span className="text-xs text-slate-500">
                        {s.cout > 0 ? `Coût ${euros(s.cout)}` : 'Sans coût'}
                        {s.baisseQualite > 0 && ` · qualité −${s.baisseQualite}`}
                        {s.baisseSatisfaction > 0 && ` · satisfaction −${s.baisseSatisfaction}`}
                      </span>
                    </button>
                  </li>
                  )
                })}
              </ul>
            </div>
          )
        })}
        {suggestions.data?.length === 0 && <p className="text-sm text-slate-500">Aucune décision possible aujourd'hui.</p>}
      </div>
    </section>
  )
}
