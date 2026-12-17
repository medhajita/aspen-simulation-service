import { AlertTriangle, CheckCircle2, Info } from 'lucide-react'
import { isPositiveEffect } from '../lib/engine'
import { money } from '../lib/format'
import type { GameEvent, Severity } from '../types/simulation'

const severityStyle: Record<Severity, string> = {
  faible: 'border-sky-200 bg-sky-50 dark:border-sky-900 dark:bg-sky-950/40',
  moyenne: 'border-amber-200 bg-amber-50 dark:border-amber-900 dark:bg-amber-950/40',
  elevee: 'border-red-200 bg-red-50 dark:border-red-900 dark:bg-red-950/40',
}
const positiveStyle = 'border-emerald-200 bg-emerald-50 dark:border-emerald-900 dark:bg-emerald-950/40'

const severityLabel: Record<Severity, string> = {
  faible: 'Gravité faible',
  moyenne: 'Gravité moyenne',
  elevee: 'Gravité élevée',
}

const sourceLabel: Record<GameEvent['source'], string> = {
  aleatoire: 'Aléa',
  regle: 'Règle du scénario',
  risque: 'Risque réalisé',
}

interface Props {
  event: GameEvent
  resourceNames: Record<string, string>
}

export default function EventEntry({ event, resourceNames }: Props) {
  const fx = event.effects
  const positive = isPositiveEffect(fx)

  const chips: { text: string; bad: boolean }[] = []
  if (fx.delayDays) chips.push({ text: `${fx.delayDays > 0 ? '+' : ''}${fx.delayDays} j`, bad: fx.delayDays > 0 })
  if (fx.extraCost) chips.push({ text: `${fx.extraCost > 0 ? '+' : ''}${money.format(fx.extraCost)}`, bad: fx.extraCost > 0 })
  if (fx.qualityDelta) chips.push({ text: `Qualité ${fx.qualityDelta > 0 ? '+' : ''}${fx.qualityDelta}`, bad: fx.qualityDelta < 0 })
  for (const id of fx.blockedResourceIds ?? []) {
    chips.push({ text: `${resourceNames[id] ?? id} indisponible`, bad: true })
  }

  const Icon = positive ? CheckCircle2 : event.severity === 'faible' ? Info : AlertTriangle
  const iconColor = positive ? 'text-emerald-600' : event.severity === 'elevee' ? 'text-red-600' : event.severity === 'moyenne' ? 'text-amber-600' : 'text-sky-600'

  return (
    <div className={`rounded-xl border p-3 ${positive ? positiveStyle : severityStyle[event.severity]}`}>
      <div className="flex items-start gap-2">
        <Icon size={18} className={`mt-0.5 shrink-0 ${iconColor}`} />
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-semibold">{event.title}</p>
            <span className="text-xs text-slate-500">Jour {event.day}</span>
          </div>
          <p className="mt-0.5 text-xs text-slate-600 dark:text-slate-300">{event.description}</p>
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <span className="rounded-md bg-white/70 px-1.5 py-0.5 text-[11px] text-slate-500 dark:bg-slate-900/60">
              {sourceLabel[event.source]} · {severityLabel[event.severity]}
            </span>
            {chips.map((c) => (
              <span
                key={c.text}
                className={`rounded-md px-1.5 py-0.5 text-[11px] font-semibold ${
                  c.bad
                    ? 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300'
                    : 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300'
                }`}
              >
                {c.text}
              </span>
            ))}
            {!event.resolved && (
              <span className="rounded-md bg-amber-100 px-1.5 py-0.5 text-[11px] font-semibold text-amber-700 dark:bg-amber-950 dark:text-amber-300">
                En cours
              </span>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}