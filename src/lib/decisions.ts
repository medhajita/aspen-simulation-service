import type { Decision, DecisionType } from '../types/simulation'
import { money } from './format'

export interface DecisionOption {
  type: DecisionType
  title: string
  description: string
  tradeoff: string
  needsActivity: boolean
  needsResource: boolean
  needsRisk: boolean
  needsAmount: boolean
  amountLabel?: string
  defaultAmount?: number
}

/** Les décisions proposées à l'étudiant */
export const decisionOptions: DecisionOption[] = [
  {
    type: 'ajouter_ressource',
    title: 'Ajouter un renfort',
    description: "Affecter une personne supplémentaire à une activité pour la faire avancer plus vite.",
    tradeoff: 'Gain de temps, mais coût plus élevé et légère baisse de qualité (intégration du renfort).',
    needsActivity: true,
    needsResource: false,
    needsRisk: false,
    needsAmount: false,
  },
  {
    type: 'accelerer_activite',
    title: 'Accélérer une activité',
    description: 'Heures supplémentaires et priorisation pour réduire le travail restant de 20 %.',
    tradeoff: 'Gain de temps, mais surcoût et baisse de qualité.',
    needsActivity: true,
    needsResource: false,
    needsRisk: false,
    needsAmount: false,
  },
  {
    type: 'reduire_perimetre',
    title: 'Réduire le périmètre',
    description: 'Retirer une partie du travail restant sur une activité (environ 30 %).',
    tradeoff: 'Gain de temps et de coût, mais forte baisse de qualité.',
    needsActivity: true,
    needsResource: false,
    needsRisk: false,
    needsAmount: false,
  },
  {
    type: 'reaffecter_ressource',
    title: 'Réaffecter une ressource',
    description: 'Mettre une ressource existante à disposition d’une autre activité.',
    tradeoff: 'Accélère l’activité cible, mais peut créer un goulot sur les autres tâches de la ressource.',
    needsActivity: true,
    needsResource: true,
    needsRisk: false,
    needsAmount: true,
    amountLabel: 'Part du temps de la ressource (%)',
    defaultAmount: 50,
  },
  {
    type: 'mitiger_risque',
    title: 'Mitiger un risque',
    description: 'Mettre en place une mesure préventive pour réduire la probabilité d’un risque.',
    tradeoff: 'Coût immédiat (1,5 % du budget), mais moins de mauvaises surprises ensuite.',
    needsActivity: false,
    needsResource: false,
    needsRisk: true,
    needsAmount: false,
  },
  {
    type: 'augmenter_budget',
    title: 'Demander une rallonge',
    description: 'Demander au sponsor une enveloppe budgétaire supplémentaire.',
    tradeoff: 'Améliore la marge budgétaire, sans effet direct sur le délai ni la qualité.',
    needsActivity: false,
    needsResource: false,
    needsRisk: false,
    needsAmount: true,
    amountLabel: 'Montant demandé (€)',
    defaultAmount: 5000,
  },
]

export function buildLabel(
  d: Pick<Decision, 'type' | 'amount'>,
  names: { activity?: string; resource?: string; risk?: string },
): string {
  const activity = names.activity ?? 'une activité'
  switch (d.type) {
    case 'ajouter_ressource':
      return `Ajouter un renfort sur « ${activity} »`
    case 'accelerer_activite':
      return `Accélérer « ${activity} »`
    case 'reduire_perimetre':
      return `Réduire le périmètre de « ${activity} »`
    case 'reaffecter_ressource':
      return `Affecter ${names.resource ?? 'une ressource'} à « ${activity} » (${d.amount ?? 50} %)`
    case 'mitiger_risque':
      return `Mitiger le risque « ${names.risk ?? 'sélectionné'} »`
    case 'augmenter_budget':
      return `Demander une rallonge de ${money.format(d.amount ?? 0)}`
    default:
      return d.type
  }
}