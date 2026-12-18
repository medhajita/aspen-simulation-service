import { useQuery } from '@tanstack/react-query'
import Erreur from '../../components/Erreur'
import { carte } from '../../components/ui'
import { useNomsEtudiants } from '../../hooks/useNomsEtudiants'
import { messageErreur } from '../../services/api'
import { classeApi } from '../../services/backend'

/** Tous les comptes étudiants de la classe, avec tentatives et scores (même sans simulation). */
export default function EtudiantsPage() {
  const { annuaire, nom } = useNomsEtudiants()
  const simulations = useQuery({ queryKey: ['classe-simulations'], queryFn: classeApi.simulations, refetchInterval: 10000 })

  // Annuaire d'abord (ordre alphabétique), puis les comptes qui ont joué mais ne sont plus listés.
  const ids = [...(annuaire.data ?? []).map((e) => e.id)]
  for (const s of simulations.data ?? []) if (!ids.includes(s.studentId)) ids.push(s.studentId)

  const lignes = ids.map((id) => {
    const sims = (simulations.data ?? []).filter((s) => s.studentId === id)
    const finies = sims.filter((s) => s.score)
    return {
      id,
      tentatives: sims.length,
      terminees: finies.length,
      scenarios: new Set(sims.map((s) => s.scenarioTitle)).size,
      meilleur: finies.length ? Math.max(...finies.map((s) => s.score!.total)) : null,
      moyenne: finies.length ? Math.round(finies.reduce((t, s) => t + s.score!.total, 0) / finies.length) : null,
      dernier: sims[0] ? (sims[0].status === 'FINISHED' ? 'Terminée' : `${sims[0].scenarioTitle} · jour ${sims[0].currentDay}`) : '—',
    }
  })

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Étudiants</h1>
        <p className="mt-1 text-slate-500">Tous les comptes de ta classe, avec leurs tentatives et leurs scores.</p>
      </div>
      {annuaire.isError && <Erreur message={`Liste des comptes indisponible : ${messageErreur(annuaire.error)}`} />}
      {simulations.isError && <Erreur message={messageErreur(simulations.error)} />}
      <section className={`${carte} overflow-x-auto`}>
        <table className="w-full text-left text-sm">
          <thead className="text-slate-500">
            <tr><th className="py-2">Étudiant</th><th>Scénarios joués</th><th>Tentatives</th><th>Terminées</th><th>Meilleur score</th><th>Score moyen</th><th>Dernière tentative</th></tr>
          </thead>
          <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
            {lignes.map((l) => (
              <tr key={l.id}>
                <td className="py-2 font-medium" title={l.id}>{nom(l.id)}</td>
                <td>{l.scenarios}</td><td>{l.tentatives}</td><td>{l.terminees}</td>
                <td className="font-bold">{l.meilleur ?? '—'}</td><td>{l.moyenne ?? '—'}</td><td>{l.dernier}</td>
              </tr>
            ))}
          </tbody>
        </table>
        {lignes.length === 0 && <p className="py-3 text-sm text-slate-500">Aucun étudiant.</p>}
      </section>
    </div>
  )
}
