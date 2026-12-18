import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Download, Plus, Upload } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'
import Confirmation from '../../components/Confirmation'
import Erreur from '../../components/Erreur'
import { btnPrimaire, btnSecondaire, carte } from '../../components/ui'
import { messageErreur } from '../../services/api'
import { scenarioApi } from '../../services/backend'
import type { RapportImport, Scenario } from '../../types/backend'

const COULEURS = { BROUILLON: 'bg-amber-100 text-amber-700', PUBLIE: 'bg-emerald-100 text-emerald-700', ARCHIVE: 'bg-slate-200 text-slate-600' }

export default function ScenariosPage() {
  const qc = useQueryClient()
  const [json, setJson] = useState('')
  const [erreur, setErreur] = useState<string | null>(null)
  const [rapport, setRapport] = useState<RapportImport | null>(null)

  const liste = useQuery({ queryKey: ['scenarios'], queryFn: scenarioApi.lister })
  const pms = useQuery({ queryKey: ['pms'], queryFn: scenarioApi.projetsPms })
  const rafraichir = () => { setErreur(null); qc.invalidateQueries({ queryKey: ['scenarios'] }) }
  const echec = (e: unknown) => setErreur(messageErreur(e))

  const importer = useMutation({ mutationFn: () => scenarioApi.importer(JSON.parse(json)), onSuccess: () => { setJson(''); rafraichir() }, onError: echec })
  const importerPms = useMutation({ mutationFn: scenarioApi.importerPms, onSuccess: (r) => { setRapport(r.rapport); rafraichir() }, onError: echec })
  const publier = useMutation({ mutationFn: scenarioApi.publier, onSuccess: rafraichir, onError: echec })
  const [aSupprimer, setASupprimer] = useState<Scenario | null>(null)
  const supprimer = useMutation({ mutationFn: scenarioApi.supprimer, onSuccess: rafraichir, onError: echec })
  const archiver = useMutation({ mutationFn: scenarioApi.archiver, onSuccess: rafraichir, onError: echec })

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Scénarios</h1>
          <p className="mt-1 text-slate-500">Crée, importe, vérifie puis publie les projets que tes étudiants vont simuler.</p>
        </div>
        <Link to="/professeur/scenarios/nouveau" className={`${btnPrimaire} flex items-center gap-2`}><Plus size={16} /> Créer un scénario</Link>
      </div>

      <Erreur message={erreur} />

      <div className="grid gap-4 lg:grid-cols-2">
        <section className={`${carte} space-y-3`}>
          <h2 className="flex items-center gap-2 font-semibold"><Upload size={18} /> Importer un JSON</h2>
          <input type="file" accept=".json,application/json" onChange={async (e) => { const f = e.target.files?.[0]; if (f) setJson(await f.text()) }} className="text-sm" />
          <textarea value={json} onChange={(e) => setJson(e.target.value)} rows={4} placeholder="Ou colle le JSON du scénario ici"
            className="w-full rounded-xl border border-slate-300 bg-white p-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-950" />
          <button disabled={!json.trim() || importer.isPending} onClick={() => { try { JSON.parse(json) } catch { setErreur('JSON invalide.'); return } importer.mutate() }} className={btnPrimaire}>Importer</button>
        </section>
        <section className={`${carte} space-y-3`}>
          <h2 className="flex items-center gap-2 font-semibold"><Download size={18} /> Importer depuis le PMS</h2>
          <p className="text-xs text-slate-500">Instantané figé. Un brouillon est créé : corrige les rôles, puis confirme les valeurs par défaut avant de publier.</p>
          {pms.isError && <Erreur message={messageErreur(pms.error)} />}
          <ul className="space-y-2">
            {pms.data?.map((p) => (
              <li key={p.id} className="flex items-center justify-between gap-2 text-sm">
                <span>{p.nom}</span>
                <button onClick={() => importerPms.mutate(p.id)} disabled={importerPms.isPending} className={btnSecondaire}>Importer</button>
              </li>
            ))}
          </ul>
          {rapport && (
            <div className="rounded-xl bg-amber-50 p-3 text-xs dark:bg-amber-950">
              <p className="font-semibold">Rapport d'import</p>
              {rapport.rejets.length > 0 && <p>Rejetés : {rapport.rejets.join(' ; ')}</p>}
              {rapport.hypotheses.length > 0 && <p>Hypothèses à confirmer : {rapport.hypotheses.join(' ; ')}</p>}
              {rapport.defauts.length > 0 && <p>Valeurs par défaut : {rapport.defauts.join(' ; ')}</p>}
            </div>
          )}
        </section>
      </div>

      {liste.isError && <Erreur message={messageErreur(liste.error)} />}
      <section className={`${carte} overflow-x-auto`}>
        <table className="w-full text-left text-sm">
          <thead className="text-slate-500"><tr><th className="pb-2">Titre</th><th>Source</th><th>Version</th><th>Statut</th><th /></tr></thead>
          <tbody>
            {liste.data?.map((s) => (
              <tr key={s.id} className="border-t border-slate-100 dark:border-slate-800">
                <td className="py-2 font-medium"><Link to={`/professeur/scenarios/${s.id}`} className="text-indigo-600 hover:underline">{s.title}</Link></td>
                <td>{s.source}</td>
                <td>v{s.latestVersion?.versionNumber ?? '—'}</td>
                <td><span className={`rounded-full px-2 py-0.5 text-xs ${COULEURS[s.status]}`}>{s.status}</span></td>
                <td className="space-x-2 text-right">
                  {s.status !== 'ARCHIVE' && !s.latestVersion?.publishedAt && <button onClick={() => publier.mutate(s.id)} className={btnSecondaire}>Publier</button>}
                  {s.status !== 'ARCHIVE' && <Link to={`/professeur/scenarios/${s.id}/modifier`} className={btnSecondaire}>Modifier</Link>}
                  {s.status !== 'ARCHIVE' && <button onClick={() => archiver.mutate(s.id)} className={btnSecondaire}>Archiver</button>}
                  <button
                    onClick={() => setASupprimer(s)}
                    className={`${btnSecondaire} text-red-600 hover:bg-red-50 dark:text-red-400 dark:hover:bg-red-950`}
                  >Supprimer</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
        {liste.data?.length === 0 && <p className="py-3 text-sm text-slate-500">Aucun scénario.</p>}
      </section>
      {aSupprimer && (
        <Confirmation
          danger
          titre="Supprimer ce scénario ?"
          message={`« ${aSupprimer.title} » et toutes ses versions seront supprimés définitivement. Si des étudiants l'ont déjà joué, la suppression sera refusée : archive-le alors.`}
          confirmer="Supprimer"
          onCancel={() => setASupprimer(null)}
          onConfirm={() => { supprimer.mutate(aSupprimer.id); setASupprimer(null) }}
        />
      )}
    </div>
  )
}
