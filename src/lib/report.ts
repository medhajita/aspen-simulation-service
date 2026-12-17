import { buildFinalReport, type SimState } from './engine'

type Cell = string | number

function csvCell(value: Cell): string {
  const text = String(value)
  return /[;"\n]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text
}

/** Rapport de performance au format CSV (séparateur « ; » pour s'ouvrir directement dans Excel en français) */
export function buildCsv(sim: SimState): string {
  const ind = sim.indicators
  const report = buildFinalReport(sim)
  const names = Object.fromEntries(sim.resources.map((r) => [r.id, r.name]))
  const rows: Cell[][] = []

  rows.push(['ASPEN - Rapport de performance'])
  rows.push(['Scénario', sim.scenarioTitle])
  rows.push(['Jour de la simulation', sim.currentDay])
  rows.push(['Statut', sim.status === 'terminee' ? 'Terminée' : 'En cours ou en pause'])
  rows.push([])

  rows.push(['INDICATEURS'])
  rows.push(['Avancement (%)', Math.round(ind.progressPercent)])
  rows.push(['Fin estimée (jour)', sim.projectedEnd])
  rows.push(['Délai cible (jours)', sim.deadlineDays])
  rows.push(['Retard par rapport au planning initial (jours)', ind.scheduleSlippageDays])
  rows.push(['Budget total (EUR)', Math.round(sim.totalBudget)])
  rows.push(['Dépensé (EUR)', Math.round(ind.budgetSpent)])
  rows.push(['Écart budgétaire (EUR, négatif = dépassement)', Math.round(ind.budgetVariance)])
  rows.push(['Qualité (/100)', Math.round(ind.quality)])
  rows.push(['Exposition aux risques (%)', Math.round(ind.riskExposure)])
  rows.push(['Score global (/100)', ind.score])
  rows.push([])

  rows.push(['ACTIVITES'])
  rows.push(['Activité', 'Durée prévue (j)', 'Avancement (%)', 'Début (jour)', 'Fin (jour)', 'Coût prévu (EUR)', 'Coût réel (EUR)'])
  for (const a of sim.activities) {
    rows.push([
      a.name,
      Math.round(sim.baseDurations[a.id] ?? a.durationDays),
      Math.round(a.progress),
      a.startDay ?? '',
      a.endDay ?? '',
      Math.round(a.plannedCost),
      Math.round(a.actualCost),
    ])
  }
  rows.push([])

  rows.push(['GOULOTS DE RESSOURCES'])
  if (sim.bottlenecks.length === 0) rows.push(['Aucun goulot détecté'])
  for (const b of sim.bottlenecks) rows.push([names[b.resourceId] ?? b.resourceId, `surcharge de ${b.overloadPercent} %`])
  rows.push([])

  rows.push(['EVENEMENTS'])
  rows.push(['Jour', 'Événement', 'Gravité', 'Origine'])
  for (const e of sim.events) rows.push([e.day, e.title, e.severity, e.source])
  rows.push([])

  rows.push(['DECISIONS'])
  rows.push(['Jour', 'Décision', 'Origine'])
  for (const d of sim.decisions) rows.push([d.day, d.label, d.source === 'ia' ? 'IA' : 'Manuelle'])
  rows.push([])

  rows.push(['SYNTHESE'])
  rows.push([report.summary])

  return rows.map((row) => row.map(csvCell).join(';')).join('\r\n')
}