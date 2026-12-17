import type {
  Activity,
  Assignment,
  Resource,
  ResourceType,
  Scenario,
} from '../types/project'
import type { Risk, RiskCategory } from '../types/simulation'

// ─── Petites fonctions pour écrire les données plus vite ───

function act(
  id: string,
  name: string,
  durationDays: number,
  plannedCost: number,
  deps: string[] = [],
  resourceIds: string[] = [],
): Activity {
  return {
    id,
    name,
    durationDays,
    plannedCost,
    actualCost: 0,
    progress: 0,
    status: 'a_faire',
    dependencies: deps.map((activityId) => ({ activityId, type: 'FS' as const })),
    requiredResourceIds: resourceIds,
  }
}

function res(
  id: string,
  name: string,
  type: ResourceType,
  role: string,
  dailyCost: number,
  skillLevel: number,
): Resource {
  return {
    id,
    name,
    type,
    role,
    dailyCost,
    capacityPercent: 100,
    skillLevel,
    available: true,
  }
}

function asg(resourceId: string, activityId: string, allocationPercent = 100): Assignment {
  return { id: `${resourceId}-${activityId}`, resourceId, activityId, allocationPercent }
}

function risk(
  id: string,
  title: string,
  description: string,
  category: RiskCategory,
  probability: number,
  impact: number,
  mitigation: string,
): Risk {
  return { id, title, description, category, probability, impact, mitigation, triggered: false }
}

// ─── Scénario 1 : facile ───

const scenario1: Scenario = {
  id: 'sc-ecommerce',
  title: "Lancement d'une boutique en ligne",
  description:
    "Une PME veut ouvrir sa boutique e-commerce avant la période des fêtes. L'équipe est petite, le périmètre est clair : idéal pour découvrir les bases de la simulation.",
  difficulty: 'facile',
  totalBudget: 40000,
  deadlineDays: 40,
  tags: ['Informatique', 'Web', 'Débutant'],
  resources: [
    res('s1-r1', 'Camille Roux', 'humaine', 'Cheffe de projet', 400, 4),
    res('s1-r2', 'Hugo Martin', 'humaine', 'Développeur backend', 450, 4),
    res('s1-r3', 'Léa Dubois', 'humaine', 'Développeuse frontend', 420, 3),
    res('s1-r4', 'Noé Bernard', 'humaine', 'Designer UI/UX', 380, 3),
    res('s1-r5', 'Inès Petit', 'humaine', 'Testeuse QA', 350, 3),
  ],
  activities: [
    act('s1-a1', 'Cadrage et spécifications', 5, 3000, [], ['s1-r1']),
    act('s1-a2', 'Conception UI/UX', 7, 4000, ['s1-a1'], ['s1-r4']),
    act('s1-a3', 'Développement backend', 12, 10000, ['s1-a1'], ['s1-r2']),
    act('s1-a4', 'Développement frontend', 12, 9000, ['s1-a2'], ['s1-r3']),
    act('s1-a5', 'Intégration du paiement', 5, 3000, ['s1-a3'], ['s1-r2']),
    act('s1-a6', 'Tests et recette', 6, 4000, ['s1-a4', 's1-a5'], ['s1-r5', 's1-r1']),
    act('s1-a7', 'Mise en production', 2, 1500, ['s1-a6'], ['s1-r2', 's1-r1']),
  ],
  assignments: [
    asg('s1-r1', 's1-a1'),
    asg('s1-r4', 's1-a2'),
    asg('s1-r2', 's1-a3'),
    asg('s1-r3', 's1-a4'),
    asg('s1-r2', 's1-a5'),
    asg('s1-r5', 's1-a6'),
    asg('s1-r1', 's1-a6', 30),
    asg('s1-r2', 's1-a7', 60),
    asg('s1-r1', 's1-a7', 40),
  ],
}

// ─── Scénario 2 : moyen ───

const scenario2: Scenario = {
  id: 'sc-renovation',
  title: "Rénovation énergétique d'un bâtiment",
  description:
    "Une mairie rénove une école : isolation, fenêtres et pompe à chaleur. Les dépendances entre corps de métier et la météo rendent le planning fragile.",
  difficulty: 'moyen',
  totalBudget: 200000,
  deadlineDays: 80,
  tags: ['Construction', 'Énergie', 'Intermédiaire'],
  resources: [
    res('s2-r1', 'Paul Lefèvre', 'humaine', 'Chef de chantier', 500, 4),
    res('s2-r2', 'Équipe maçonnerie', 'humaine', 'Isolation et façades', 650, 3),
    res('s2-r3', 'Équipe menuiserie', 'humaine', 'Pose des fenêtres', 520, 3),
    res('s2-r4', 'Sarah Moreau', 'humaine', 'Ingénieure thermique', 550, 5),
    res('s2-r5', 'Électricien agréé', 'humaine', 'Installation électrique', 480, 4),
    res('s2-r6', 'Échafaudage et grue', 'materielle', 'Équipement de chantier', 300, 3),
  ],
  activities: [
    act('s2-a1', 'Diagnostic et permis', 8, 6000, [], ['s2-r4']),
    act('s2-a2', 'Désamiantage et dépose', 10, 22000, ['s2-a1'], ['s2-r1', 's2-r6']),
    act('s2-a3', 'Isolation des façades', 20, 55000, ['s2-a2'], ['s2-r2', 's2-r6']),
    act('s2-a4', 'Remplacement des fenêtres', 12, 38000, ['s2-a2'], ['s2-r3']),
    act('s2-a5', 'Installation pompe à chaleur', 15, 42000, ['s2-a3'], ['s2-r4', 's2-r5']),
    act('s2-a6', 'Électricité et finitions', 10, 12000, ['s2-a4', 's2-a5'], ['s2-r5', 's2-r1']),
    act('s2-a7', 'Réception et contrôle', 4, 3000, ['s2-a6'], ['s2-r1', 's2-r4']),
  ],
  assignments: [
    asg('s2-r4', 's2-a1'),
    asg('s2-r1', 's2-a2'),
    asg('s2-r6', 's2-a2'),
    asg('s2-r2', 's2-a3'),
    asg('s2-r6', 's2-a3'),
    asg('s2-r3', 's2-a4'),
    asg('s2-r4', 's2-a5', 50),
    asg('s2-r5', 's2-a5', 70),
    asg('s2-r5', 's2-a6', 100),
    asg('s2-r1', 's2-a6', 50),
    asg('s2-r1', 's2-a7', 70),
    asg('s2-r4', 's2-a7', 50),
  ],
}

// ─── Scénario 3 : difficile ───

const scenario3: Scenario = {
  id: 'sc-migration-si',
  title: "Migration du système d'information",
  description:
    "Une entreprise migre son système vers une nouvelle architecture sans interrompre l'activité. Beaucoup de dépendances, des experts rares et un risque de sécurité élevé.",
  difficulty: 'difficile',
  totalBudget: 350000,
  deadlineDays: 100,
  tags: ['Informatique', 'Cybersécurité', 'Avancé'],
  resources: [
    res('s3-r1', 'Mathis Garcia', 'humaine', 'Architecte SI', 700, 5),
    res('s3-r2', 'Clara Fontaine', 'humaine', 'Développeuse senior', 600, 4),
    res('s3-r3', 'Yanis Haddad', 'humaine', 'Ingénieur données', 620, 4),
    res('s3-r4', 'Élise Girard', 'humaine', 'Experte cybersécurité', 680, 5),
    res('s3-r5', 'Serveur de pré-production', 'materielle', 'Environnement de test', 150, 3),
    res('s3-r6', 'Antoine Lambert', 'humaine', 'Formateur', 400, 3),
  ],
  activities: [
    act('s3-a1', "Audit de l'existant", 10, 18000, [], ['s3-r1']),
    act('s3-a2', 'Architecture cible', 12, 30000, ['s3-a1'], ['s3-r1']),
    act('s3-a3', 'Migration des données', 25, 70000, ['s3-a2'], ['s3-r3', 's3-r5']),
    act('s3-a4', 'Développement des interfaces', 30, 85000, ['s3-a2'], ['s3-r2']),
    act('s3-a5', 'Sécurisation et conformité', 15, 35000, ['s3-a2'], ['s3-r4']),
    act('s3-a6', 'Tests de charge et recette', 15, 40000, ['s3-a3', 's3-a4', 's3-a5'], ['s3-r5', 's3-r2']),
    act('s3-a7', 'Formation des utilisateurs', 8, 15000, ['s3-a4'], ['s3-r6']),
    act('s3-a8', 'Bascule en production', 5, 20000, ['s3-a6', 's3-a7'], ['s3-r1', 's3-r3']),
  ],
  assignments: [
    asg('s3-r1', 's3-a1'),
    asg('s3-r1', 's3-a2'),
    asg('s3-r3', 's3-a3'),
    asg('s3-r5', 's3-a3'),
    asg('s3-r2', 's3-a4'),
    asg('s3-r4', 's3-a5'),
    asg('s3-r5', 's3-a6'),
    asg('s3-r2', 's3-a6', 50),
    asg('s3-r6', 's3-a7'),
    asg('s3-r1', 's3-a8', 60),
    asg('s3-r3', 's3-a8', 80),
  ],
}

// ─── Exports ───

export const mockScenarios: Scenario[] = [scenario1, scenario2, scenario3]

/** Risques de chaque scénario, indexés par id de scénario */
export const mockRisks: Record<string, Risk[]> = {
  'sc-ecommerce': [
    risk('s1-k1', 'Départ du développeur backend', "L'unique développeur backend devient indisponible.", 'ressource', 2, 5, 'Documenter le code et former un remplaçant'),
    risk('s1-k2', 'Changement de besoins client', 'Le client modifie les spécifications en cours de route.', 'planning', 4, 3, 'Valider le périmètre par écrit'),
    risk('s1-k3', 'Faille dans le module de paiement', "Une vulnérabilité est découverte pendant l'intégration.", 'technique', 3, 4, 'Utiliser un prestataire de paiement certifié'),
  ],
  'sc-renovation': [
    risk('s2-k1', "Présence d'amiante plus importante", 'Le désamiantage révèle plus de matériaux contaminés que prévu.', 'budget', 3, 5, 'Prévoir une réserve et un second diagnostic'),
    risk('s2-k2', 'Intempéries prolongées', 'La pluie bloque les travaux de façade.', 'planning', 4, 3, 'Planifier des tâches intérieures en alternance'),
    risk('s2-k3', 'Retard de livraison des fenêtres', 'Le fournisseur livre avec plusieurs semaines de retard.', 'planning', 3, 4, 'Commander tôt et suivre le fournisseur'),
    risk('s2-k4', 'Malfaçon sur isolation', 'Un défaut de pose réduit la performance énergétique.', 'qualite', 2, 4, 'Contrôles intermédiaires par la thermicienne'),
  ],
  'sc-migration-si': [
    risk('s3-k1', 'Perte ou corruption de données', 'La migration altère des données critiques.', 'technique', 3, 5, 'Sauvegardes et migrations de test'),
    risk('s3-k2', 'Indisponibilité de l’experte cyber', "L'experte est sollicitée sur un incident ailleurs.", 'ressource', 3, 4, 'Identifier un second expert'),
    risk('s3-k3', 'Dépassement du budget licences', 'Les coûts de licences de la nouvelle plateforme augmentent.', 'budget', 4, 3, 'Négocier un contrat à prix fixe'),
    risk('s3-k4', 'Résistance au changement', 'Les utilisateurs refusent la nouvelle interface.', 'qualite', 4, 3, 'Impliquer les utilisateurs et former tôt'),
    risk('s3-k5', 'Incompatibilité des interfaces', 'Les anciennes applications ne communiquent pas avec le nouveau système.', 'technique', 4, 4, 'Tests d’intégration précoces'),
  ],
}