import { useMutation, useQuery } from '@tanstack/react-query'
import { Play } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Erreur from '../../components/Erreur'
import { btnPrimaire, btnSecondaire, carte } from '../../components/ui'
import { useSimulationCourante } from '../../hooks/useSimulationCourante'
import { euros } from '../../lib/commandes'
import { messageErreur } from '../../services/api'
import { scenarioApi, simulationApi } from '../../services/backend'

export default function ProjetsPage() {
  const navigate = useNavigate()
  const { choisir } = useSimulationCourante()
  const [erreur, setErreur] = useState<string | null>(null)
  const liste = useQuery({ queryKey: ['scenarios'], queryFn: scenarioApi.lister })
  const demarrer = useMutation({
    mutationFn: simulationApi.demarrer,
    onSuccess: (sim) => { choisir(sim.id); navigate('/etudiant/simulation') },
    onError: (e) => setErreur(messageErreur(e)),
  })
  const mesSimulations = useQuery({ queryKey: ['mes-simulations'], queryFn: simulationApi.lister })
  const publies = liste.data?.filter((s) => s.status === 'PUBLIE') ?? []

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Projets</h1>
        <p className="mt-1 text-slate-500">Choisis un projet à piloter. Chaque simulation se joue jour par jour.</p>
      </div>
      {mesSimulations.data && mesSimulations.data.length > 0 && (
        <section className={`${carte} space-y-3`}>
          <h2 className="font-semibold">Mes simulations</h2>
          <ul className="divide-y divide-slate-100 dark:divide-slate-800">
            {mesSimulations.data.map((s) => (
              <li key={s.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <span>
                  <span className="font-medium">{s.scenarioTitle}</span>
                  <span className="ml-2 text-slate-500">
                    {s.status === 'FINISHED' ? 'terminée' : `jour ${s.currentDay}`} · {new Date(s.createdAt).toLocaleDateString('fr-FR')}
                  </span>
                </span>
                <button onClick={() => { choisir(s.id); navigate('/etudiant/simulation') }} className={btnSecondaire}>
                  {s.status === 'FINISHED' ? 'Voir' : 'Reprendre'}
                </button>
              </li>
            ))}
          </ul>
        </section>
      )}
      <Erreur message={erreur} />
      {liste.isError && <Erreur message={messageErreur(liste.error)} />}
      {liste.isSuccess && publies.length === 0 && <p className="text-slate-500">Aucun projet publié par ton professeur pour l'instant.</p>}
      <div className="grid gap-4 md:grid-cols-2">
        {publies.map((s) => {
          const c = s.latestVersion?.content
          return (
            <article key={s.id} className={`${carte} space-y-3`}>
              <h2 className="text-lg font-semibold">{s.title}</h2>
              {c && (
                <>
                  <p className="text-sm text-slate-500">{c.metadonnees.objectif}</p>
                  <ul className="flex flex-wrap gap-2 text-xs">
                    <li className="rounded-full bg-slate-100 px-2 py-1 dark:bg-slate-800">{c.calendrier.duree} jours</li>
                    <li className="rounded-full bg-slate-100 px-2 py-1 dark:bg-slate-800">Budget {euros(c.metadonnees.budget)}</li>
                    <li className="rounded-full bg-slate-100 px-2 py-1 dark:bg-slate-800">{c.taches.length} tâches</li>
                    <li className="rounded-full bg-slate-100 px-2 py-1 dark:bg-slate-800">{c.personnes.length} personnes</li>
                  </ul>
                </>
              )}
              <button onClick={() => demarrer.mutate(s.id)} disabled={demarrer.isPending} className={`${btnPrimaire} flex items-center gap-2`}>
                <Play size={14} /> Démarrer la simulation
              </button>
            </article>
          )
        })}
      </div>
    </div>
  )
}
