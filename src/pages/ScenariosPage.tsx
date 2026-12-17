import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Play, Plus, Upload } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import Erreur from '../components/Erreur'
import { useSimulationCourante } from '../hooks/useSimulationCourante'
import { euros } from '../lib/commandes'
import { messageErreur } from '../services/api'
import { scenarioApi, simulationApi } from '../services/backend'

const bouton = 'rounded-xl px-3 py-2 text-sm font-medium disabled:opacity-60'

export default function ScenariosPage() {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const { choisir } = useSimulationCourante()
  const [json, setJson] = useState('')
  const [erreur, setErreur] = useState<string | null>(null)

  const liste = useQuery({ queryKey: ['scenarios'], queryFn: scenarioApi.lister })
  const rafraichir = () => qc.invalidateQueries({ queryKey: ['scenarios'] })
  const echec = (e: unknown) => setErreur(messageErreur(e))

  const importer = useMutation({
    mutationFn: () => scenarioApi.importer(JSON.parse(json)),
    onSuccess: () => { setJson(''); setErreur(null); rafraichir() },
    onError: echec,
  })
  const publier = useMutation({ mutationFn: scenarioApi.publier, onSuccess: () => { setErreur(null); rafraichir() }, onError: echec })
  const archiver = useMutation({ mutationFn: scenarioApi.archiver, onSuccess: () => { setErreur(null); rafraichir() }, onError: echec })
  const demarrer = useMutation({
    mutationFn: simulationApi.demarrer,
    onSuccess: (sim) => { choisir(sim.id); navigate('/simulation') },
    onError: echec,
  })

  const lireFichier = async (f: File | undefined) => { if (f) setJson(await f.text()) }

  return (
    <div className="mx-auto max-w-5xl space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Scénarios</h1>
          <p className="mt-1 text-slate-500">Crée ou importe un scénario, publie-le, puis démarre une simulation.</p>
        </div>
        <Link to="/scenarios/new" className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 text-sm font-medium text-white hover:bg-indigo-700">
          <Plus size={16} /> Créer un scénario
        </Link>
      </div>

      <Erreur message={erreur} />

      <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <h2 className="flex items-center gap-2 font-semibold"><Upload size={18} /> Importer un scénario (JSON)</h2>
        <input type="file" accept=".json,application/json" onChange={(e) => lireFichier(e.target.files?.[0])} className="text-sm" />
        <textarea
          value={json}
          onChange={(e) => setJson(e.target.value)}
          rows={6}
          placeholder='{"metadonnees": {...}, "calendrier": {...}, ...}'
          className="w-full rounded-xl border border-slate-300 bg-white p-3 font-mono text-xs dark:border-slate-700 dark:bg-slate-950"
        />
        <button
          disabled={!json.trim() || importer.isPending}
          onClick={() => {
            try { JSON.parse(json) } catch { setErreur('JSON invalide.'); return }
            importer.mutate()
          }}
          className={`${bouton} bg-indigo-600 text-white hover:bg-indigo-700`}
        >
          Importer
        </button>
      </section>

      {liste.isLoading && <div className="h-32 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />}
      {liste.isError && <Erreur message={messageErreur(liste.error)} />}

      <div className="grid gap-4 md:grid-cols-2">
        {liste.data?.map((s) => {
          const c = s.latestVersion?.content
          return (
            <article key={s.id} className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-start justify-between gap-2">
                <h3 className="font-semibold">{s.title}</h3>
                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-xs dark:bg-slate-800">{s.status}</span>
              </div>
              {c && (
                <p className="text-sm text-slate-500">
                  {c.metadonnees.objectif} · {c.calendrier.duree} jours · budget {euros(c.metadonnees.budget)} ·{' '}
                  {c.taches.length} tâches · {c.personnes.length} personnes
                </p>
              )}
              <div className="flex flex-wrap gap-2">
                {s.status === 'BROUILLON' && (
                  <button onClick={() => publier.mutate(s.id)} disabled={publier.isPending} className={`${bouton} bg-emerald-600 text-white hover:bg-emerald-700`}>Publier</button>
                )}
                {s.status === 'PUBLIE' && (
                  <button onClick={() => demarrer.mutate(s.id)} disabled={demarrer.isPending} className={`${bouton} flex items-center gap-2 bg-indigo-600 text-white hover:bg-indigo-700`}>
                    <Play size={14} /> Démarrer
                  </button>
                )}
                {s.status !== 'ARCHIVE' && (
                  <button onClick={() => archiver.mutate(s.id)} disabled={archiver.isPending} className={`${bouton} border border-slate-300 hover:bg-slate-100 dark:border-slate-700 dark:hover:bg-slate-800`}>Archiver</button>
                )}
              </div>
            </article>
          )
        })}
        {liste.data?.length === 0 && <p className="text-slate-500">Aucun scénario.</p>}
      </div>
    </div>
  )
}
