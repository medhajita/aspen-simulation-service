import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Check, Pencil, Trash2, X } from 'lucide-react'
import { useState } from 'react'
import Confirmation from '../../components/Confirmation'
import Erreur from '../../components/Erreur'
import Pagination from '../../components/Pagination'
import { btnPrimaire, btnSecondaire, carte, champ } from '../../components/ui'
import { messageErreur } from '../../services/api'
import { classeApi } from '../../services/backend'

type Cible = { type: 'classe'; nom: string } | { type: 'etudiant'; id: string; nom: string }

/** Classes du professeur, création de comptes étudiants et vue d'ensemble de leurs scores. */
export default function EtudiantsPage() {
  const qc = useQueryClient()
  const classes = useQuery({ queryKey: ['classes'], queryFn: classeApi.classes })
  const etudiants = useQuery({ queryKey: ['classe-etudiants'], queryFn: classeApi.etudiants, retry: false })
  const simulations = useQuery({ queryKey: ['classe-simulations'], queryFn: classeApi.simulations, refetchInterval: 10000 })

  const [nouvelleClasse, setNouvelleClasse] = useState('')
  const [form, setForm] = useState({ username: '', email: '', motDePasse: '', classe: '' })
  const [page, setPage] = useState(1)
  const [erreur, setErreur] = useState<string | null>(null)
  const [succes, setSucces] = useState<string | null>(null)
  const [classeEdit, setClasseEdit] = useState<{ ancien: string; nom: string } | null>(null)
  const [etudiantEdit, setEtudiantEdit] = useState<{ id: string; email: string; classe: string; motDePasse: string } | null>(null)
  const [aSupprimer, setASupprimer] = useState<Cible | null>(null)
  const rafraichir = () => ['classes', 'classe-etudiants', 'classe-simulations'].forEach((k) => qc.invalidateQueries({ queryKey: [k] }))
  const echec = (e: unknown) => { setSucces(null); setErreur(messageErreur(e)) }
  const reussi = (m: string) => { setErreur(null); setSucces(m); rafraichir() }

  const renommer = useMutation({
    mutationFn: (v: { ancien: string; nom: string }) => classeApi.renommerClasse(v.ancien, v.nom),
    onSuccess: () => { setClasseEdit(null); reussi('Classe renommée.') },
    onError: echec,
  })
  const modifier = useMutation({
    mutationFn: (v: { id: string; email: string; classe: string; motDePasse: string }) =>
      classeApi.modifierEtudiant(v.id, { email: v.email, classe: v.classe, ...(v.motDePasse ? { motDePasse: v.motDePasse } : {}) }),
    onSuccess: () => { setEtudiantEdit(null); reussi('Étudiant modifié.') },
    onError: echec,
  })
  const supprimer = useMutation({
    mutationFn: async (c: Cible) => { if (c.type === 'classe') await classeApi.supprimerClasse(c.nom); else await classeApi.supprimerEtudiant(c.id) },
    onSuccess: (_r, c) => { setASupprimer(null); reussi(c.type === 'classe' ? 'Classe supprimée.' : 'Compte supprimé.') },
    onError: (e) => { setASupprimer(null); echec(e) },
  })

  const ajouterClasse = useMutation({
    mutationFn: () => classeApi.creerClasse(nouvelleClasse.trim()),
    onSuccess: () => { setNouvelleClasse(''); setErreur(null); qc.invalidateQueries({ queryKey: ['classes'] }) },
    onError: (e) => setErreur(messageErreur(e)),
  })
  const creer = useMutation({
    mutationFn: () => classeApi.creerEtudiant({ ...form, classe: form.classe || classes.data?.[0] || '' }),
    onSuccess: (e) => {
      setSucces(`Compte « ${e.nom} » créé dans ${e.classe}. Il devra changer son mot de passe à la première connexion.`)
      setErreur(null)
      setForm({ ...form, username: '', email: '', motDePasse: '' })
      qc.invalidateQueries({ queryKey: ['classe-etudiants'] })
    },
    onError: (e) => { setSucces(null); setErreur(messageErreur(e)) },
  })

  const lignes = (etudiants.data ?? []).map((e) => {
    const sims = (simulations.data ?? []).filter((s) => s.studentId === e.id)
    const finies = sims.filter((s) => s.score)
    return {
      ...e,
      tentatives: sims.length,
      terminees: finies.length,
      meilleur: finies.length ? Math.max(...finies.map((s) => s.score!.total)) : null,
      moyenne: finies.length ? Math.round(finies.reduce((t, s) => t + s.score!.total, 0) / finies.length) : null,
    }
  })
  const TAILLE = 10
  // Reste dans les bornes si la liste raccourcit.
  const pageCourante = Math.min(page, Math.max(1, Math.ceil(lignes.length / TAILLE)))
  const visibles = lignes.slice((pageCourante - 1) * TAILLE, pageCourante * TAILLE)
  const pret = form.username.trim() && form.email.trim() && form.motDePasse.length >= 8 && (form.classe || classes.data?.length)

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Étudiants</h1>
        <p className="mt-1 text-slate-500">Crée tes classes, ajoute des comptes étudiants et suis leurs scores.</p>
      </div>
      <Erreur message={erreur} />
      {succes && <p className="rounded-xl border border-emerald-400 p-3 text-sm">{succes}</p>}

      <section className={`${carte} space-y-3`}>
        <h2 className="font-semibold">Mes classes</h2>
        <div className="flex flex-wrap gap-2">
          {classes.data?.map((c) =>
            classeEdit?.ancien === c ? (
              <form key={c} className="flex items-center gap-1" onSubmit={(e) => { e.preventDefault(); if (classeEdit.nom.trim()) renommer.mutate({ ancien: c, nom: classeEdit.nom.trim() }) }}>
                <input className={champ} autoFocus value={classeEdit.nom} onChange={(e) => setClasseEdit({ ancien: c, nom: e.target.value })} />
                <button className={btnSecondaire} aria-label="Valider" disabled={renommer.isPending}><Check size={14} /></button>
                <button type="button" className={btnSecondaire} aria-label="Annuler" onClick={() => setClasseEdit(null)}><X size={14} /></button>
              </form>
            ) : (
              <span key={c} className="flex items-center gap-1 rounded-full bg-indigo-100 py-1 pl-3 pr-1 text-sm text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300">
                {c}
                <button aria-label={`Renommer ${c}`} className="rounded-full p-1 hover:bg-indigo-200 dark:hover:bg-indigo-900" onClick={() => setClasseEdit({ ancien: c, nom: c })}><Pencil size={13} /></button>
                <button aria-label={`Supprimer ${c}`} className="rounded-full p-1 hover:bg-indigo-200 dark:hover:bg-indigo-900" onClick={() => setASupprimer({ type: 'classe', nom: c })}><Trash2 size={13} /></button>
              </span>
            ),
          )}
          {classes.data?.length === 0 && <p className="text-sm text-slate-500">Aucune classe : crée la première.</p>}
        </div>
        <form className="flex gap-2" onSubmit={(e) => { e.preventDefault(); if (nouvelleClasse.trim()) ajouterClasse.mutate() }}>
          <input className={`${champ} flex-1`} placeholder="Nom de la nouvelle classe" value={nouvelleClasse} onChange={(e) => setNouvelleClasse(e.target.value)} />
          <button className={btnSecondaire} disabled={!nouvelleClasse.trim() || ajouterClasse.isPending}>Créer la classe</button>
        </form>
      </section>

      <section className={`${carte} space-y-3`}>
        <h2 className="font-semibold">Créer un étudiant</h2>
        <form className="grid gap-3 sm:grid-cols-2" onSubmit={(e) => { e.preventDefault(); if (pret) creer.mutate() }}>
          <input className={champ} placeholder="Nom d'utilisateur" autoComplete="off" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })} />
          <input className={champ} type="email" placeholder="Email" autoComplete="off" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
          <input className={champ} type="password" placeholder="Mot de passe temporaire (8 caractères min.)" autoComplete="new-password" value={form.motDePasse} onChange={(e) => setForm({ ...form, motDePasse: e.target.value })} />
          <select className={champ} value={form.classe || classes.data?.[0] || ''} onChange={(e) => setForm({ ...form, classe: e.target.value })}>
            {classes.data?.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
          <button className={`${btnPrimaire} sm:col-span-2`} disabled={!pret || creer.isPending}>Créer le compte</button>
        </form>
      </section>

      <section className={`${carte} overflow-x-auto`}>
        <h2 className="mb-3 font-semibold">Étudiants de mes classes</h2>
        {etudiants.isError && <Erreur message={messageErreur(etudiants.error)} />}
        <table className="w-full text-left text-sm">
          <thead className="text-slate-500">
            <tr><th className="py-2">Étudiant</th><th>Email</th><th>Classe</th><th>Tentatives</th><th>Terminées</th><th>Meilleur score</th><th>Score moyen</th><th className="text-right">Actions</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {visibles.map((l) => etudiantEdit?.id === l.id ? (
              <tr key={l.id}>
                <td className="py-2 font-medium">{l.nom}</td>
                <td><input className={`${champ} w-full`} type="email" value={etudiantEdit.email} onChange={(e) => setEtudiantEdit({ ...etudiantEdit, email: e.target.value })} /></td>
                <td>
                  <select className={champ} value={etudiantEdit.classe} onChange={(e) => setEtudiantEdit({ ...etudiantEdit, classe: e.target.value })}>
                    {classes.data?.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </td>
                <td colSpan={4}><input className={`${champ} w-full`} type="password" autoComplete="new-password" placeholder="Nouveau mot de passe temporaire (optionnel, 8 min.)" value={etudiantEdit.motDePasse} onChange={(e) => setEtudiantEdit({ ...etudiantEdit, motDePasse: e.target.value })} /></td>
                <td className="whitespace-nowrap text-right">
                  <button className={btnSecondaire} aria-label="Valider" disabled={modifier.isPending || !etudiantEdit.email.trim() || (etudiantEdit.motDePasse !== '' && etudiantEdit.motDePasse.length < 8)} onClick={() => modifier.mutate(etudiantEdit)}><Check size={14} /></button>{' '}
                  <button className={btnSecondaire} aria-label="Annuler" onClick={() => setEtudiantEdit(null)}><X size={14} /></button>
                </td>
              </tr>
            ) : (
              <tr key={l.id}>
                <td className="py-2 font-medium">{l.nom}</td><td>{l.email ?? '—'}</td><td>{l.classe ?? '—'}</td>
                <td>{l.tentatives}</td><td>{l.terminees}</td><td className="font-bold">{l.meilleur ?? '—'}</td><td>{l.moyenne ?? '—'}</td>
                <td className="whitespace-nowrap text-right">
                  <button className={btnSecondaire} aria-label={`Modifier ${l.nom}`} onClick={() => setEtudiantEdit({ id: l.id, email: l.email ?? '', classe: l.classe ?? classes.data?.[0] ?? '', motDePasse: '' })}><Pencil size={14} /></button>{' '}
                  <button className={btnSecondaire} aria-label={`Supprimer ${l.nom}`} onClick={() => setASupprimer({ type: 'etudiant', id: l.id, nom: l.nom })}><Trash2 size={14} /></button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {lignes.length === 0 && <p className="py-3 text-sm text-slate-500">Aucun étudiant dans tes classes.</p>}
        <Pagination page={pageCourante} taille={TAILLE} total={lignes.length} onChange={setPage} />
      </section>
      {aSupprimer && (
        <Confirmation
          titre={aSupprimer.type === 'classe' ? 'Supprimer la classe ?' : 'Supprimer ce compte ?'}
          message={aSupprimer.type === 'classe'
            ? `« ${aSupprimer.nom} » sera supprimée. Impossible si elle contient encore des étudiants.`
            : `Le compte « ${aSupprimer.nom} » sera supprimé définitivement. Ses simulations ne seront plus rattachées à un étudiant.`}
          confirmer="Supprimer"
          danger
          onConfirm={() => supprimer.mutate(aSupprimer)}
          onCancel={() => setASupprimer(null)}
        />
      )}
    </div>
  )
}
