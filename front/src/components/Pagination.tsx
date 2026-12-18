import { ChevronLeft, ChevronRight } from 'lucide-react'
import { btnSecondaire } from './ui'

interface Props {
  page: number
  taille: number
  total: number
  onChange: (page: number) => void
}

/** Pagination simple (page 1 = première) avec le rang des éléments affichés. */
export default function Pagination({ page, taille, total, onChange }: Props) {
  const pages = Math.max(1, Math.ceil(total / taille))
  if (total <= taille) return null
  const debut = (page - 1) * taille + 1
  const fin = Math.min(page * taille, total)
  return (
    <nav aria-label="Pagination" className="mt-3 flex items-center justify-between gap-3 text-sm">
      <span className="text-slate-500">{debut}–{fin} sur {total}</span>
      <div className="flex items-center gap-2">
        <button className={btnSecondaire} disabled={page <= 1} onClick={() => onChange(page - 1)} aria-label="Page précédente"><ChevronLeft size={16} /></button>
        <span>Page {page} / {pages}</span>
        <button className={btnSecondaire} disabled={page >= pages} onClick={() => onChange(page + 1)} aria-label="Page suivante"><ChevronRight size={16} /></button>
      </div>
    </nav>
  )
}
