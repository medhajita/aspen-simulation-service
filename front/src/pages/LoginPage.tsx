import { GraduationCap, Loader2, School } from 'lucide-react'
import { useState, type SyntheticEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import AuthShell from '../components/AuthShell'
import Erreur from '../components/Erreur'
import { useAuth } from '../hooks/useAuth'
import { MODE_DEV } from '../services/keycloak'
import { messageErreur } from '../services/api'
import type { Role } from '../types/auth'

const inputClass =
  'w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 dark:border-slate-700 dark:bg-slate-900 dark:focus:ring-indigo-900'

const TEXTES: Record<Role, { titre: string; sous: string; autre: string; lien: string; icone: typeof School }> = {
  etudiant: {
    titre: 'Espace étudiant',
    sous: 'Pilote un projet jour après jour et prends tes décisions.',
    autre: 'Tu es enseignant ?',
    lien: '/login/professeur',
    icone: GraduationCap,
  },
  professeur: {
    titre: 'Espace professeur',
    sous: 'Crée des scénarios, publie-les et suis ta classe.',
    autre: 'Tu es étudiant ?',
    lien: '/login',
    icone: School,
  },
}

export default function LoginPage({ role }: { role: Role }) {
  const { user, pret, login } = useAuth()
  const navigate = useNavigate()
  const [organisation, setOrganisation] = useState('classe-dev')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)
  const t = TEXTES[role]
  const Icone = t.icone

  if (!pret) return <AuthShell><p className="text-slate-500">Connexion…</p></AuthShell>
  if (user) return <Navigate to={`/${user.role}`} replace />

  const handleSubmit = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await login(role, organisation.trim())
      if (MODE_DEV) navigate(`/${role}`)
    } catch (err) {
      setError(messageErreur(err))
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell>
      <form onSubmit={handleSubmit} className="w-full max-w-sm space-y-5">
        <div>
          <div className="mb-3 inline-flex rounded-xl bg-indigo-100 p-3 text-indigo-600 dark:bg-indigo-950"><Icone size={24} /></div>
          <h2 className="text-2xl font-bold">{t.titre}</h2>
          <p className="mt-1 text-sm text-slate-500">{t.sous}</p>
        </div>

        {MODE_DEV ? (
          <div>
            <label htmlFor="organisation" className="mb-1 block text-sm font-medium">Classe</label>
            <input id="organisation" required value={organisation} onChange={(e) => setOrganisation(e.target.value)} className={inputClass} />
            <p className="mt-1 text-xs text-slate-500">Mode test : connexion par faux jeton, sans mot de passe.</p>
          </div>
        ) : (
          <p className="text-sm text-slate-500">Tu seras redirigé vers la page de connexion sécurisée. Utilise ton compte personnel.</p>
        )}

        <Erreur message={error} />

        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 font-medium text-white transition-colors hover:bg-indigo-700 disabled:opacity-60"
        >
          {loading && <Loader2 size={18} className="animate-spin" />}
          {MODE_DEV ? 'Se connecter' : 'Se connecter avec mon compte'}
        </button>

        <p className="text-center text-sm text-slate-500">
          {t.autre}{' '}
          <Link to={t.lien} className="font-medium text-indigo-600 hover:underline">Changer d'espace</Link>
        </p>
      </form>
    </AuthShell>
  )
}
