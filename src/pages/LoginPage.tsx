
import { Loader2 } from 'lucide-react'
import { useState, type SyntheticEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router-dom'
import AuthShell from '../components/AuthShell'
import { useAuth } from '../hooks/useAuth'
import { USE_MOCK } from '../services/api'
import { DEMO_EMAIL, DEMO_PASSWORD } from '../services/authService'

const inputClass =
  'w-full rounded-xl border border-slate-300 bg-white px-4 py-2.5 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 dark:border-slate-700 dark:bg-slate-900 dark:focus:ring-indigo-900'

export default function LoginPage() {
  const { user, login } = useAuth()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)

  if (user) return <Navigate to="/scenarios" replace />

  const handleSubmit = async (e: SyntheticEvent<HTMLFormElement>) => {
    e.preventDefault()
    setError('')
    setLoading(true)
    try {
      await login(email, password)
      navigate('/scenarios')
    } catch (err) {
      setError(
        err instanceof Error && USE_MOCK ? err.message : 'Connexion impossible. Vérifie ton email et ton mot de passe.',
      )
    } finally {
      setLoading(false)
    }
  }

  return (
    <AuthShell>
      <form onSubmit={handleSubmit} className="w-full max-w-sm space-y-5">
        <div>
          <h2 className="text-2xl font-bold">Connexion</h2>
          <p className="mt-1 text-sm text-slate-500">Accède à ton espace de simulation.</p>
        </div>

        <div>
          <label htmlFor="email" className="mb-1 block text-sm font-medium">
            Email
          </label>
          <input
            id="email"
            type="email"
            required
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            placeholder="prenom.nom@edu.ece.fr"
            className={inputClass}
          />
        </div>

        <div>
          <label htmlFor="password" className="mb-1 block text-sm font-medium">
            Mot de passe
          </label>
          <input
            id="password"
            type="password"
            required
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            className={inputClass}
          />
        </div>

        {error && (
          <p className="rounded-xl bg-red-50 px-4 py-2 text-sm text-red-600 dark:bg-red-950 dark:text-red-300">
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="flex w-full items-center justify-center gap-2 rounded-xl bg-indigo-600 px-4 py-2.5 font-medium text-white transition-colors hover:bg-indigo-700 disabled:opacity-60"
        >
          {loading && <Loader2 size={18} className="animate-spin" />}
          Se connecter
        </button>

        <p className="text-center text-sm text-slate-500">
          Pas encore de compte ?{' '}
          <Link to="/register" className="font-medium text-indigo-600 hover:underline">
            Créer un compte
          </Link>
        </p>

        {USE_MOCK && (
          <div className="rounded-xl bg-slate-100 p-3 text-center text-xs text-slate-600 dark:bg-slate-800 dark:text-slate-300">
            Mode démonstration.{' '}
            <button
              type="button"
              onClick={() => {
                setEmail(DEMO_EMAIL)
                setPassword(DEMO_PASSWORD)
              }}
              className="font-medium text-indigo-600 hover:underline"
            >
              Utiliser le compte démo
            </button>
          </div>
        )}
      </form>
    </AuthShell>
  )
}