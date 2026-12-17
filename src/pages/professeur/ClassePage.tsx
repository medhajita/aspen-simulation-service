import { useQuery } from '@tanstack/react-query'
import Erreur from '../../components/Erreur'
import { carte } from '../../components/ui'
import { messageErreur } from '../../services/api'
import { classeApi } from '../../services/backend'

export default function ClassePage() {
  const vue = useQuery({ queryKey: ['classe'], queryFn: classeApi.vue, refetchInterval: 10000 })
  const d = vue.data
  const cartes: [string, string][] = d ? [
    ['Simulations', String(d.simulations ?? 0)],
    ['En cours', String(d.enCours ?? 0)],
    ['Terminées', String(d.terminees ?? 0)],
    ['Score moyen', d.scoreMoyen != null ? `${d.scoreMoyen} / 100` : '—'],
    ['Avancement moyen', d.avancementMoyen != null ? `${d.avancementMoyen} %` : '—'],
  ] : []
  return (
    <div className="mx-auto max-w-5xl space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Ma classe</h1>
        <p className="mt-1 text-slate-500">Vue d'ensemble des simulations de tes étudiants (mise à jour automatique).</p>
      </div>
      {vue.isError && <Erreur message={messageErreur(vue.error)} />}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        {cartes.map(([l, v]) => <div key={l} className={carte}><p className="text-sm text-slate-500">{l}</p><p className="text-2xl font-bold">{v}</p></div>)}
      </div>
      {d && !d.simulations && <p className="text-sm text-slate-500">Aucune simulation dans la classe pour l'instant.</p>}
    </div>
  )
}
