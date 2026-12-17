import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import type { Role } from '../types/auth'

/** Réserve un espace à un rôle ; l'autre rôle est renvoyé vers le sien. */
export default function ProtectedRoute({ role }: { role: Role }) {
  const { user, pret } = useAuth()
  if (!pret) return <div className="p-8 text-slate-500">Connexion…</div>
  if (!user) return <Navigate to={role === 'professeur' ? '/login/professeur' : '/login'} replace />
  if (user.role !== role) return <Navigate to={`/${user.role}`} replace />
  return <Outlet />
}
