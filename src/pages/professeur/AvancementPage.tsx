import { useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import Erreur from '../../components/Erreur'
import { carte } from '../../components/ui'
import { messageErreur } from '../../services/api'
import { classeApi, scenarioApi } from '../../services/backend'

/** Avancement classe par classe : pour chaque scénario, les étudiants et leur progression. */
export default function AvancementPage() {
  const classes = useQuery({ queryKey: ['classes'], queryFn: classeApi.classes })
  const etudiants = useQuery({ queryKey: ['classe-etudiants'], queryFn: classeApi.etudiants, retry: false })
  const scenarios = useQuery({ queryKey: ['scenarios'], queryFn: scenarioApi.lister })
  const simulations = useQuery({ queryKey: ['classe-simulations'], queryFn: classeApi.simulations, refetchInterval: 10000 })

  const actifs = (scenarios.data ?? []).filter((s) => s.status === 'PUBLIE')
  const erreur = [classes, etudiants, scenarios, simulations].find((q) => q.isError)

  return (
    <div className="mx-auto max-w-6xl space-y-8">
      <div>
        <h1 className="text-3xl font-bold">Avancement</h1>
        <p className="mt-1 text-slate-500">Classe par classe, scénario par scénario (mise à jour automatique).</p>
      </div>
      {erreur && <Erreur message={messageErreur(erreur.error)} />}
      {classes.data?.length === 0 && (
        <p className="text-sm text-slate-500">Aucune classe. <Link to="/professeur/etudiants" className="text-indigo-600 hover:underline">Crée ta première classe</Link> et ajoute des étudiants.</p>
      )}

      {classes.data?.map((classe) => {
        const membres = (etudiants.data ?? []).filter((e) => e.classe === classe)
        return (
          <section key={classe} className="space-y-4">
            <h2 className="text-2xl font-semibold">{classe} <span className="text-base font-normal text-slate-500">· {membres.length} étudiant(s)</span></h2>
            {membres.length === 0 && <p className="text-sm text-slate-500">Aucun étudiant dans cette classe.</p>}
            {membres.length > 0 && scenarios.isSuccess && actifs.length === 0 && <p className="text-sm text-slate-500">Aucun scénario publié.</p>}
            {membres.length > 0 && actifs.map((sc) => (
              <div key={sc.id} className={`${carte} overflow-x-auto`}>
                <h3 className="mb-2 font-semibold"><Link to={`/professeur/scenarios/${sc.id}`} className="text-indigo-600 hover:underline">{sc.title}</Link></h3>
                <table className="w-full text-left text-sm">
                  <thead className="text-slate-500"><tr><th className="py-2">Étudiant</th><th>Progression</th><th>Tentatives</th><th>Terminées</th><th>Meilleur score</th><th>Dernier score</th></tr></thead>
                  <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                    {membres.map((m) => {
                      const sims = (simulations.data ?? []).filter((s) => s.studentId === m.id && s.scenarioId === sc.id)
                      const finies = sims.filter((s) => s.score)
                      const derniere = sims[0] // la plus récente d'abord
                      const duree = sc.latestVersion?.content.calendrier.duree
                      return (
                        <tr key={m.id}>
                          <td className="py-2 font-medium">{m.nom}</td>
                          <td>{!derniere ? <span className="text-slate-500">Pas commencé</span> : derniere.status === 'FINISHED' ? 'Terminée' : `Jour ${derniere.currentDay}${duree ? ` / ${duree}` : ''}`}</td>
                          <td>{sims.length}</td><td>{finies.length}</td>
                          <td className="font-bold">{finies.length ? Math.max(...finies.map((s) => s.score!.total)) : '—'}</td>
                          <td>{finies[0]?.score?.total ?? '—'}</td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
            ))}
          </section>
        )
      })}
    </div>
  )
}
