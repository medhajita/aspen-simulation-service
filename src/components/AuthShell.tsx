import { Rocket } from 'lucide-react'
import type { ReactNode } from 'react'

export default function AuthShell({ children }: { children: ReactNode }) {
  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div className="hidden flex-col justify-between bg-gradient-to-br from-indigo-600 via-indigo-700 to-slate-900 p-12 text-white lg:flex">
        <div className="flex items-center gap-3">
          <div className="rounded-xl bg-white/15 p-2">
            <Rocket size={24} />
          </div>
          <span className="text-2xl font-bold">ASPEN</span>
        </div>
        <div>
          <h1 className="text-4xl font-bold leading-tight">
            Apprends à piloter un projet,
            <br />
            sans risquer un vrai projet.
          </h1>
          <p className="mt-4 max-w-md text-indigo-100">
            Planifie, affecte tes ressources, affronte les imprévus et observe l'effet de chaque décision sur les
            délais, les coûts, la qualité et les risques.
          </p>
        </div>
        <p className="text-sm text-indigo-200">Accelerated Simulated Project for Engineering</p>
      </div>
      <div className="flex items-center justify-center p-6">{children}</div>
    </div>
  )
}