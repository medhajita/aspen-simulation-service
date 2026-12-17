import type { DecisionPreview } from '../lib/engine'
import { money } from '../lib/format'

function Item({ label, value, tone }: { label: string; value: string; tone: 'good' | 'bad' | 'neutral' }) {
  const color = tone === 'good' ? 'text-emerald-600' : tone === 'bad' ? 'text-red-600' : 'text-slate-500'
  return (
    <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-800/60">
      <p className="text-xs text-slate-500">{label}</p>
      <p className={`mt-0.5 text-sm font-bold ${color}`}>{value}</p>
    </div>
  )
}

const sign = (n: number) => (n > 0 ? `+${n}` : `${n}`)

export default function PreviewPanel({ preview }: { preview: DecisionPreview }) {
  const { delayDays, extraCost, budgetDelta, qualityDelta, scoreDelta } = preview
  return (
    <div>
      <p className="mb-2 text-xs font-semibold uppercase text-slate-500">Effets estimés</p>
      <div className="grid grid-cols-2 gap-2">
        <Item
          label="Fin du projet"
          value={delayDays === 0 ? 'Inchangée' : `${sign(delayDays)} jour(s)`}
          tone={delayDays < 0 ? 'good' : delayDays > 0 ? 'bad' : 'neutral'}
        />
        <Item
          label="Coût immédiat"
          value={extraCost === 0 ? 'Aucun' : `${extraCost > 0 ? '+' : ''}${money.format(extraCost)}`}
          tone={extraCost > 0 ? 'bad' : 'neutral'}
        />
        <Item
          label="Qualité"
          value={qualityDelta === 0 ? 'Inchangée' : sign(qualityDelta)}
          tone={qualityDelta > 0 ? 'good' : qualityDelta < 0 ? 'bad' : 'neutral'}
        />
        <Item
          label="Score global"
          value={scoreDelta === 0 ? 'Inchangé' : `${sign(scoreDelta)} pt(s)`}
          tone={scoreDelta > 0 ? 'good' : scoreDelta < 0 ? 'bad' : 'neutral'}
        />
        {budgetDelta !== 0 && (
          <div className="col-span-2">
            <Item label="Budget total" value={`+${money.format(budgetDelta)}`} tone="good" />
          </div>
        )}
      </div>
      <p className="mt-2 text-xs text-slate-500">
        Estimation à partir de l'état actuel : les événements à venir peuvent encore changer le résultat.
      </p>
    </div>
  )
}