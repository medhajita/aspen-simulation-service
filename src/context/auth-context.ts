import { createContext } from 'react'
import type { Role, User } from '../types/auth'

export interface AuthContextValue {
  user: User | null
  login: (role: Role, organisation: string) => Promise<void>
  logout: () => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)
