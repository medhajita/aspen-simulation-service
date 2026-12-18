import { useEffect } from 'react'
import { btnSecondaire } from './ui'

interface Props {
  titre: string
  message: string
  confirmer: string
  danger?: boolean
  onConfirm: () => void
  onCancel: () => void
}

/** Fenêtre de confirmation intégrée au site (remplace window.confirm). */
export default function Confirmation({ titre, message, confirmer, danger, onConfirm, onCancel }: Props) {
  useEffect(() => {
    const fermer = (e: KeyboardEvent) => { if (e.key === 'Escape') onCancel() }
    window.addEventListener('keydown', fermer)
    return () => window.removeEventListener('keydown', fermer)
  }, [onCancel])

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4" onClick={onCancel}>
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="confirmation-titre"
        className="w-full max-w-md space-y-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-xl dark:border-slate-700 dark:bg-slate-900"
        onClick={(e) => e.stopPropagation()}
      >
        <h2 id="confirmation-titre" className="text-lg font-semibold">{titre}</h2>
        <p className="text-sm text-slate-600 dark:text-slate-400">{message}</p>
        <div className="flex justify-end gap-2">
          <button onClick={onCancel} className={btnSecondaire} autoFocus>Annuler</button>
          <button
            onClick={onConfirm}
            className={`rounded-xl px-4 py-2 text-sm font-medium text-white ${danger ? 'bg-red-600 hover:bg-red-700' : 'bg-indigo-600 hover:bg-indigo-700'}`}
          >
            {confirmer}
          </button>
        </div>
      </div>
    </div>
  )
}
