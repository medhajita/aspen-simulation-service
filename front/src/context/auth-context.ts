import { createContext } from 'react'
import type { Role, User } from '../types/auth'

export interface AuthContextValue {
  user: User | null
  /** false tant que la session Keycloak n'est pas vérifiée. */
  pret: boolean
  /** Mode test : organisation demandée. Mode Keycloak : redirection vers la page de connexion. */
  login: (role: Role, organisation?: string) => Promise<void>
  logout: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)
