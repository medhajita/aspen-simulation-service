import { Loader2 } from 'lucide-react'
import { useState, type SyntheticEvent } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import AuthShell from '../components/AuthShell'
import Erreur from '../components/Erreur'
import { useAuth } from '../hooks/useAuth'
import { messageErreur } from '../services/api'
import { UTILISATEURS_DEV } from '../services/authService'

const inputClass =
  'w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 dark:border-slate-700 dark:bg-slate-900 dark:focus:ring-indigo-900'

export default function LoginPage() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const [utilisateur, setUtilisateur] = useState(UTILISATEURS_DEV[0].id)
  const [organisation, setOrganisation] = useState('classe-dev')
  const [error, setError] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  if (user) return <Navigate to="/scenarios" replace />

  const handleSubmit = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError(null)
    setLoading(true)
    try {
      await login(utilisateur, organisation.trim())
      navigate('/scenarios')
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
          <h2 className="text-2xl font-bold">Connexion</h2>
          <p className="mt-1 text-sm text-slate-500">
            Mode développement : choisis un utilisateur de test (faux jeton, sans mot de passe).
          </p>
        </div>

        <div>
          <label htmlFor="utilisateur" className="mb-1 block text-sm font-medium">Utilisateur</label>
          <select id="utilisateur" value={utilisateur} onChange={(e) => setUtilisateur(e.target.value)} className={inputClass}>
            {UTILISATEURS_DEV.map((u) => (
              <option key={u.id} value={u.id}>{u.libelle}</option>
            ))}
          </select>
        </div>

        <div>
          <label htmlFor="organisation" className="mb-1 block text-sm font-medium">Classe</label>
          <input id="organisation" required value={organisation} onChange={(e) => setOrganisation(e.target.value)} className={inputClass} />
        </div>

        <Erreur message={error} />

        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 font-medium text-white transition-colors hover:bg-indigo-700 disabled:opacity-60"
        >
          {loading && <Loader2 size={18} className="animate-spin" />}
          Se connecter
        </button>
      </form>
    </AuthShell>
  )
}
