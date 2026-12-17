import { Hammer } from 'lucide-react'

export default function PlaceholderPage({ title, description }: { title: string; description: string }) {
  return (
    <div className="mx-auto max-w-3xl">
      <h1 className="text-3xl font-bold">{title}</h1>
      <p className="mt-1 text-slate-500">{description}</p>
      <div className="mt-8 flex flex-col items-center rounded-2xl border border-dashed border-slate-300 p-12 text-center dark:border-slate-700">
        <Hammer size={32} className="text-slate-400" />
        <p className="mt-3 font-medium">Écran en construction</p>
        <p className="text-sm text-slate-500">Il sera réalisé dans une prochaine étape.</p>
      </div>
    </div>
  )
}