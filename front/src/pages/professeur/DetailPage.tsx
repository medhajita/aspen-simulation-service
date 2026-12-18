import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft } from 'lucide-react'
import { Link, useParams } from 'react-router-dom'
import Erreur from '../../components/Erreur'
import { btnPrimaire, btnSecondaire, carte } from '../../components/ui'
import { euros } from '../../lib/commandes'
import { messageErreur } from '../../services/api'
import { useNomsEtudiants } from '../../hooks/useNomsEtudiants'
import { classeApi, scenarioApi } from '../../services/backend'

export default function DetailPage() {
  const { id } = useParams<{ id: string }>()
  const qc = useQueryClient()
  const scenario = useQuery({ queryKey: ['scenario', id], queryFn: () => scenarioApi.lire(id!) })
  const stats = useQuery({ queryKey: ['stats', id], queryFn: () => scenarioApi.stats(id!), retry: false })
  const simulations = useQuery({ queryKey: ['classe-simulations'], queryFn: classeApi.simulations, refetchInterval: 10000 })
  const { nom } = useNomsEtudiants()
  const valider = useMutation({ mutationFn: () => scenarioApi.validerDefauts(id!), onSuccess: () => qc.invalidateQueries({ queryKey: ['scenario', id] }) })

  if (scenario.isError) return <Erreur message={messageErreur(scenario.error)} />
  const s = scenario.data
  const c = s?.latestVersion?.content
  if (!s || !c) return <div className="h-40 animate-pulse rounded-2xl bg-slate-200 dark:bg-slate-800" />

  // Une ligne par étudiant : tentatives = nombre de simulations lancées sur ce scénario.
  const parEtudiant = new Map<string, NonNullable<typeof simulations.data>>()
  for (const sim of simulations.data ?? []) {
    if (sim.scenarioId !== s.id) continue
    parEtudiant.set(sim.studentId, [...(parEtudiant.get(sim.studentId) ?? []), sim])
  }
  const etudiants = [...parEtudiant.entries()].map(([id, liste]) => {
    const finies = liste.filter((x) => x.score) // déjà triées de la plus récente à la plus ancienne
    return {
      id,
      tentatives: liste.length,
      terminees: finies.length,
      meilleur: finies.length ? Math.max(...finies.map((x) => x.score!.total)) : null,
      dernier: finies[0]?.score?.total ?? null,
      avancement: liste[0].status === 'FINISHED' ? 'Terminée' : `Jour ${liste[0].currentDay}`,
    }
  })

  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <Link to="/professeur/scenarios" className="flex items-center gap-1 text-sm text-indigo-600 hover:underline"><ArrowLeft size={14} /> Scénarios</Link>
      <div className="flex items-start justify-between gap-3">
        <div>
          <h1 className="text-3xl font-bold">{s.title}</h1>
          <p className="mt-1 text-slate-500">{c.metadonnees.objectif} · {s.status} · version {s.latestVersion?.versionNumber}{s.latestVersion?.publishedAt ? '' : ' (brouillon)'} · source {s.source}</p>
        </div>
        {s.status !== 'ARCHIVE' && <Link to={`/professeur/scenarios/${s.id}/modifier`} className={btnSecondaire}>Modifier</Link>}
      </div>

      {s.source === 'PMS' && s.latestVersion?.defaultsValidated === false && (
        <div className={`${carte} flex items-center justify-between gap-3 border-amber-400`}>
          <p className="text-sm">Import PMS : aléas, décisions et notation sont des valeurs par défaut. Vérifie-les puis confirme.</p>
          <button onClick={() => valider.mutate()} disabled={valider.isPending} className={btnPrimaire}>Confirmer les valeurs par défaut</button>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-3">
        <div className={carte}><p className="text-sm text-slate-500">Budget</p><p className="text-xl font-bold">{euros(c.metadonnees.budget)}</p></div>
        <div className={carte}><p className="text-sm text-slate-500">Durée</p><p className="text-xl font-bold">{c.calendrier.duree} jours</p></div>
        <div className={carte}>
          <p className="text-sm text-slate-500">Usage par la classe</p>
          {stats.data ? <p className="text-sm">{stats.data.simulations} simulation(s), {stats.data.terminees} terminée(s){stats.data.scoreMoyen != null && ` · moyenne ${stats.data.scoreMoyen}/100`}</p> : <p className="text-sm text-slate-500">Aucune simulation.</p>}
        </div>
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <section className={carte}>
          <h2 className="mb-2 font-semibold">Tâches</h2>
          <ul className="space-y-1 text-sm">{c.taches.map((t) => <li key={t.id}><strong>{t.id}</strong> {t.nom} · {t.effort} j · {t.roleRequis}{t.dependances.length > 0 && ` · après ${t.dependances.join(', ')}`}</li>)}</ul>
        </section>
        <section className={carte}>
          <h2 className="mb-2 font-semibold">Personnes</h2>
          <ul className="space-y-1 text-sm">{c.personnes.map((p) => <li key={p.id}>{p.nom} · {p.role} · {euros(p.coutParJour)}/j</li>)}</ul>
        </section>
        <section className={carte}>
          <h2 className="mb-2 font-semibold">Aléas (cachés à l'étudiant)</h2>
          <ul className="space-y-1 text-sm">{c.aleas?.map((a) => <li key={a.id}>{a.type} · {a.probabilite} % · valeur {a.valeur}</li>)}</ul>
        </section>
        <section className={carte}>
          <h2 className="mb-2 font-semibold">Décisions disponibles</h2>
          <ul className="space-y-1 text-sm">{c.modelesDecision?.map((m) => <li key={m.type}>{m.type} · coût {euros(m.cout)}{m.baisseQualite > 0 && ` · qualité −${m.baisseQualite}`}{m.baisseSatisfaction > 0 && ` · satisfaction −${m.baisseSatisfaction}`}</li>)}</ul>
          {c.notation && <p className="mt-3 text-xs text-slate-500">Notation : délai {c.notation.delai} · budget {c.notation.budget} · qualité {c.notation.qualite} · satisfaction {c.notation.satisfaction}</p>}
        </section>
      </div>
      <section className={`${carte} overflow-x-auto`}>
        <h2 className="mb-3 font-semibold">Étudiants, scores et tentatives</h2>
        {etudiants.length === 0 ? (
          <p className="text-sm text-slate-500">Aucun étudiant n'a encore joué ce scénario.</p>
        ) : (
          <table className="w-full text-left text-sm">
            <thead className="text-slate-500"><tr><th className="py-2">Étudiant</th><th>Tentatives</th><th>Terminées</th><th>Meilleur score</th><th>Dernier score</th><th>Avancement actuel</th></tr></thead>
            <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
              {etudiants.map((e) => (
                <tr key={e.id}>
                  <td className="py-2 font-medium" title={e.id}>{nom(e.id)}</td>
                  <td>{e.tentatives}</td><td>{e.terminees}</td>
                  <td className="font-bold">{e.meilleur ?? '—'}</td><td>{e.dernier ?? '—'}</td><td>{e.avancement}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </section>
    </div>
  )
}
