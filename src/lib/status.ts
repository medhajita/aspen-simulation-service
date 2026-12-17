import type { ActivityStatus } from '../types/project'

export const statusLabel: Record<ActivityStatus, string> = {
  a_faire: 'À faire',
  en_cours: 'En cours',
  terminee: 'Terminée',
  bloquee: 'Bloquée',
}

export const statusStyle: Record<ActivityStatus, string> = {
  a_faire: 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300',
  en_cours: 'bg-indigo-100 text-indigo-700 dark:bg-indigo-950 dark:text-indigo-300',
  terminee: 'bg-emerald-100 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300',
  bloquee: 'bg-red-100 text-red-700 dark:bg-red-950 dark:text-red-300',
}