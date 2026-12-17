import { Download, Printer } from 'lucide-react'
import { buildCsv } from '../lib/report'
import type { SimState } from '../lib/engine'

export default function ReportActions({ sim }: { sim: SimState }) {
  const exportCsv = () => {
    // Le BOM (\uFEFF) permet à Excel d'afficher correctement les accents
    const blob = new Blob(['\uFEFF', buildCsv(sim)], { type: 'text/csv;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `rapport-aspen-jour-${sim.currentDay}.csv`
    link.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="no-print flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm dark:border-slate-800 dark:bg-slate-900">
      <p className="text-sm text-slate-500">
        Rapport de performance : retard, écart budgétaire, goulots de ressources, événements et décisions.
      </p>
      <div className="flex gap-2">
        <button
          onClick={exportCsv}
          className="flex items-center gap-2 rounded-xl bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
        >
          <Download size={16} /> Exporter (CSV)
        </button>
        <button
          onClick={() => window.print()}
          className="flex items-center gap-2 rounded-xl border border-slate-300 px-4 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800"
        >
          <Printer size={16} /> Imprimer / PDF
        </button>
      </div>
    </div>
  )
}