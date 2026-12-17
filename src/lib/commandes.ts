import type { Commande, ContenuScenario } from '../types/backend'

export const euros = (n: number) => `${n.toLocaleString('fr-FR')} €`

export interface Famille { type: string; titre: string; explication: string }

/** Les six types de décision, dans l'ordre d'affichage. */
export const FAMILLES: Famille[] = [
  { type: 'AFFECTER_PERSONNE', titre: "Changer l'affectation", explication: "Une personne travaille sur une seule tâche par jour, et seulement si son rôle correspond." },
  { type: 'AJOUTER_RENFORT', titre: 'Ajouter un renfort', explication: 'Une personne externe de plus pendant 3 jours (payant).' },
  { type: 'HEURES_SUPPLEMENTAIRES', titre: 'Heures supplémentaires', explication: 'La tâche avance plus vite, mais l\'équipe se fatigue (à 3, risque d\'absence).' },
  { type: 'DECALER_TACHE', titre: 'Décaler une tâche', explication: 'La tâche démarre plus tard.' },
  { type: 'REDUIRE_PERIMETRE', titre: 'Réduire le périmètre', explication: 'Tâche plus courte d\'un jour, au prix de la qualité.' },
  { type: 'DEMANDER_PROLONGATION', titre: 'Demander une prolongation', explication: '+2 jours de délai, la satisfaction du client baisse.' },
]

/** Phrase lisible pour une commande, avec les noms du scénario. */
export function decrire(c: Commande, contenu?: ContenuScenario): string {
  const tache = (id: unknown) => {
    const t = contenu?.taches.find((x) => x.id === id)
    return t ? `« ${t.nom || t.id} »` : `la tâche ${String(id)}`
  }
  const personne = (id: unknown) => {
    const p = contenu?.personnes.find((x) => x.id === id)
    return p ? `${p.nom || p.id} (${p.role})` : String(id)
  }
  switch (c.type) {
    case 'AFFECTER_PERSONNE': return `Affecter ${personne(c.personneId)} à ${tache(c.tacheId)}`
    case 'AJOUTER_RENFORT': return `Ajouter un renfort sur ${tache(c.tacheId)}`
    case 'DECALER_TACHE': return `Décaler ${tache(c.tacheId)} de ${String(c.jours ?? 1)} jour(s)`
    case 'REDUIRE_PERIMETRE': return `Réduire le périmètre de ${tache(c.tacheId)}`
    case 'HEURES_SUPPLEMENTAIRES': return `Heures supplémentaires sur ${tache(c.tacheId)}`
    case 'DEMANDER_PROLONGATION': return 'Demander une prolongation du délai'
    default: return c.type
  }
}
