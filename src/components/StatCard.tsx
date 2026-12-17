import type { LucideIcon } from 'lucide-react'

type Tone = 'default' | 'good' | 'warn' | 'bad'

const tones: Record<Tone, string> = {
  default: 'bg-indigo-100 text-indigo-600 dark:bg-indigo-950 dark:text-indigo-300',
  good: 'bg-emerald-100 text-emerald-600 dark:bg-emerald-950 dark:text-emerald-300',
  warn: 'bg-amber-100 text-amber-600 dark:bg-amber-950 dark:text-amber-300',
  bad: 'bg-red-100 text-red-600 dark:bg-red-950 dark:text-red-300',
}

interface Props {
  label: string
  value: string
  hint?: string
  icon: LucideIcon
  tone?: Tone
}

export default function StatCard({ label, value, hint, icon: Icon, tone = 'default' }: Props) {
  return (
    <div className="flex items-start gap-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <div className={`rounded-xl p-2.5 ${tones[tone]}`}>
        <Icon size={20} />
      </div>
      <div className="min-w-0">
        <p className="text-sm text-slate-500">{label}</p>
        <p className="text-xl font-bold">{value}</p>
        {hint && <p className="mt-0.5 text-xs text-slate-500">{hint}</p>}
      </div>
    </div>
  )
}