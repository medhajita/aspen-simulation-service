
import { useState, type ReactNode } from 'react'
import { authService } from '../services/authService'
import { TOKEN_KEY, USER_KEY } from '../services/api'
import type { AuthResult, User } from '../types/auth'
import { AuthContext } from './auth-context'

function loadUser(): User | null {
  try {
    const raw = localStorage.getItem(USER_KEY)
    return raw ? (JSON.parse(raw) as User) : null
  } catch {
    return null
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(loadUser)

  const persist = (result: AuthResult) => {
    localStorage.setItem(TOKEN_KEY, result.token)
    localStorage.setItem(USER_KEY, JSON.stringify(result.user))
    setUser(result.user)
  }

  const login = async (email: string, password: string) => {
    persist(await authService.login(email, password))
  }

  const register = async (name: string, email: string, password: string) => {
    persist(await authService.register(name, email, password))
  }

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
    setUser(null)
  }

  return <AuthContext.Provider value={{ user, login, register, logout }}>{children}</AuthContext.Provider>
}