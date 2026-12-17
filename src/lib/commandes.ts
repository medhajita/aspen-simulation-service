import type { Commande } from '../types/backend'

const TITRES: Record<string, string> = {
  AFFECTER_PERSONNE: 'Affecter une personne',
  AJOUTER_RENFORT: 'Ajouter un renfort',
  DECALER_TACHE: 'Décaler une tâche',
  REDUIRE_PERIMETRE: 'Réduire le périmètre',
  HEURES_SUPPLEMENTAIRES: 'Heures supplémentaires',
  DEMANDER_PROLONGATION: 'Demander une prolongation',
}

export function libelleCommande(c: Commande): string {
  const titre = TITRES[c.type] ?? c.type
  const details = Object.entries(c)
    .filter(([k]) => k !== 'type')
    .map(([k, v]) => `${k} : ${String(v)}`)
  return details.length ? `${titre} (${details.join(', ')})` : titre
}

export const euros = (n: number) => `${n.toLocaleString('fr-FR')} €`
