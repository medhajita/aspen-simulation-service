export const money = new Intl.NumberFormat('fr-FR', {
  style: 'currency',
  currency: 'EUR',
  maximumFractionDigits: 0,
})

export type CriticalityLevel = 'faible' | 'modere' | 'eleve'

/** Échelle du plan de projet : 1-5 faible, 6-12 modéré, 15-25 élevé */
export function criticalityLevel(score: number): CriticalityLevel {
  if (score <= 5) return 'faible'
  if (score <= 12) return 'modere'
  return 'eleve'
}

export const levelLabel: Record<CriticalityLevel, string> = {
  faible: 'Faible',
  modere: 'Modéré',
  eleve: 'Élevé',
}

export const levelBadge: Record<CriticalityLevel, string> = {
  faible: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  modere: 'bg-amber-100 text-amber-700 dark:bg-amber-950 dark:text-amber-300',
  eleve: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
}

export const levelCell: Record<CriticalityLevel, string> = {
  faible: 'bg-emerald-200 dark:bg-emerald-900/60',
  modere: 'bg-amber-200 dark:bg-amber-900/60',
  eleve: 'bg-red-300 dark:bg-red-900/70',
}