import { useMutation, useQueryClient } from '@tanstack/react-query'
import { Plus, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Erreur from '../components/Erreur'
import { carte } from '../components/Contexte'
import { messageErreur } from '../services/api'
import { scenarioApi } from '../services/backend'

const champ = 'rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm dark:border-slate-700 dark:bg-slate-950'
type T = { id: string; nom: string; effort: number; roleRequis: string; dependances: string }
type P = { id: string; nom: string; role: string; coutParJour: number; tacheId: string }

// Valeurs par défaut des aléas, décisions et notation (CLAUDE.md §11 : à valider par l'enseignant).
const DEFAUTS = {
  aleas: [
    { id: 'absence', type: 'ABSENCE', probabilite: 15, valeur: 2 },
    { id: 'retard', type: 'RETARD', probabilite: 10, valeur: 1 },
    { id: 'surcout', type: 'SURCOUT', probabilite: 10, valeur: 500 },
  ],
  modelesDecision: [
    { type: 'AFFECTER_PERSONNE', cout: 0, baisseQualite: 0, baisseSatisfaction: 0, disponibleAPartirDuJour: 1 },
    { type: 'AJOUTER_RENFORT', cout: 900, baisseQualite: 0, baisseSatisfaction: 0, disponibleAPartirDuJour: 1 },
    { type: 'DECALER_TACHE', cout: 0, baisseQualite: 0, baisseSatisfaction: 0, disponibleAPartirDuJour: 1 },
    { type: 'REDUIRE_PERIMETRE', cout: 0, baisseQualite: 10, baisseSatisfaction: 0, disponibleAPartirDuJour: 1 },
    { type: 'HEURES_SUPPLEMENTAIRES', cout: 150, baisseQualite: 0, baisseSatisfaction: 0, disponibleAPartirDuJour: 1 },
    { type: 'DEMANDER_PROLONGATION', cout: 0, baisseQualite: 0, baisseSatisfaction: 10, disponibleAPartirDuJour: 1 },
  ],
  notation: { delai: 40, budget: 25, qualite: 20, satisfaction: 15 },
}

export default function ScenarioEditorPage() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [titre, setTitre] = useState('')
  const [objectif, setObjectif] = useState('')
  const [budget, setBudget] = useState(20000)
  const [duree, setDuree] = useState(10)
  const [taches, setTaches] = useState<T[]>([{ id: 'A', nom: '', effort: 2, roleRequis: 'DEV', dependances: '' }])
  const [personnes, setPersonnes] = useState<P[]>([{ id: 'p1', nom: '', role: 'DEV', coutParJour: 300, tacheId: 'A' }])
  const [erreur, setErreur] = useState<string | null>(null)

  const creer = useMutation({
    mutationFn: () =>
      scenarioApi.importer({
        metadonnees: { titre, objectif, budget },
        calendrier: { duree },
        taches: taches.map((t) => ({
          id: t.id, nom: t.nom, effort: t.effort, roleRequis: t.roleRequis,
          dependances: t.dependances.split(',').map((d) => d.trim()).filter(Boolean),
        })),
        personnes: personnes.map((p) => ({ id: p.id, nom: p.nom, role: p.role, coutParJour: p.coutParJour })),
        affectationsInitiales: personnes.filter((p) => p.tacheId).map((p) => ({ personneId: p.id, tacheId: p.tacheId })),
        ...DEFAUTS,
      }),
    onSuccess: () => { qc.invalidateQueries({ queryKey: ['scenarios'] }); navigate('/scenarios') },
    onError: (e) => setErreur(messageErreur(e)),
  })

  const maj = <X,>(liste: X[], set: (l: X[]) => void, i: number, patch: Partial<X>) =>
    set(liste.map((x, k) => (k === i ? { ...x, ...patch } : x)))

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <h1 className="text-3xl font-bold">Nouveau scénario</h1>
      <Erreur message={erreur} />

      <section className={`${carte} grid gap-3 sm:grid-cols-2`}>
        <input className={champ} placeholder="Titre" value={titre} onChange={(e) => setTitre(e.target.value)} />
        <input className={champ} placeholder="Objectif" value={objectif} onChange={(e) => setObjectif(e.target.value)} />
        <label className="text-sm">Budget (€) <input type="number" className={`${champ} ml-2 w-28`} value={budget} onChange={(e) => setBudget(+e.target.value)} /></label>
        <label className="text-sm">Durée (jours) <input type="number" className={`${champ} ml-2 w-20`} value={duree} onChange={(e) => setDuree(+e.target.value)} /></label>
      </section>

      <section className={`${carte} space-y-2`}>
        <h2 className="font-semibold">Tâches</h2>
        {taches.map((t, i) => (
          <div key={i} className="flex flex-wrap gap-2">
            <input className={`${champ} w-16`} placeholder="Id" value={t.id} onChange={(e) => maj(taches, setTaches, i, { id: e.target.value })} />
            <input className={`${champ} flex-1`} placeholder="Nom" value={t.nom} onChange={(e) => maj(taches, setTaches, i, { nom: e.target.value })} />
            <input className={`${champ} w-20`} type="number" title="Effort (jours)" value={t.effort} onChange={(e) => maj(taches, setTaches, i, { effort: +e.target.value })} />
            <input className={`${champ} w-28`} placeholder="Rôle requis" value={t.roleRequis} onChange={(e) => maj(taches, setTaches, i, { roleRequis: e.target.value })} />
            <input className={`${champ} w-28`} placeholder="Dépend de (A,B)" value={t.dependances} onChange={(e) => maj(taches, setTaches, i, { dependances: e.target.value })} />
            <button onClick={() => setTaches(taches.filter((_, k) => k !== i))} aria-label="Retirer"><Trash2 size={16} /></button>
          </div>
        ))}
        <button onClick={() => setTaches([...taches, { id: '', nom: '', effort: 1, roleRequis: 'DEV', dependances: '' }])} className="flex items-center gap-1 text-sm text-indigo-600"><Plus size={14} /> Tâche</button>
      </section>

      <section className={`${carte} space-y-2`}>
        <h2 className="font-semibold">Personnes</h2>
        {personnes.map((p, i) => (
          <div key={i} className="flex flex-wrap gap-2">
            <input className={`${champ} w-20`} placeholder="Id" value={p.id} onChange={(e) => maj(personnes, setPersonnes, i, { id: e.target.value })} />
            <input className={`${champ} flex-1`} placeholder="Nom" value={p.nom} onChange={(e) => maj(personnes, setPersonnes, i, { nom: e.target.value })} />
            <input className={`${champ} w-28`} placeholder="Rôle" value={p.role} onChange={(e) => maj(personnes, setPersonnes, i, { role: e.target.value })} />
            <input className={`${champ} w-24`} type="number" title="Coût par jour" value={p.coutParJour} onChange={(e) => maj(personnes, setPersonnes, i, { coutParJour: +e.target.value })} />
            <input className={`${champ} w-24`} placeholder="Tâche initiale" value={p.tacheId} onChange={(e) => maj(personnes, setPersonnes, i, { tacheId: e.target.value })} />
            <button onClick={() => setPersonnes(personnes.filter((_, k) => k !== i))} aria-label="Retirer"><Trash2 size={16} /></button>
          </div>
        ))}
        <button onClick={() => setPersonnes([...personnes, { id: '', nom: '', role: 'DEV', coutParJour: 300, tacheId: '' }])} className="flex items-center gap-1 text-sm text-indigo-600"><Plus size={14} /> Personne</button>
      </section>

      <p className="text-xs text-slate-500">Aléas, décisions disponibles et notation : valeurs par défaut, à confirmer par l'enseignant.</p>
      <button onClick={() => creer.mutate()} disabled={creer.isPending || !titre.trim()} className="rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700 disabled:opacity-60">Créer le scénario</button>
    </div>
  )
}
