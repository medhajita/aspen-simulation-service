import { useState, type ReactNode } from 'react'
import { authService } from '../services/authService'
import { TOKEN_KEY, USER_KEY } from '../services/api'
import type { Role, User } from '../types/auth'
import { AuthContext } from './auth-context'

function loadUser(): User | null {
  try {
    const raw = localStorage.getItem(USER_KEY)
    const u = raw ? (JSON.parse(raw) as User) : null
    return u?.role ? u : null
  } catch {
    return null
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(loadUser)

  const login = async (role: Role, organisation: string) => {
    const result = await authService.login(role, organisation)
    localStorage.setItem(TOKEN_KEY, result.token)
    localStorage.setItem(USER_KEY, JSON.stringify(result.user))
    setUser(result.user)
  }

  const logout = () => {
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(USER_KEY)
    localStorage.removeItem('aspen_simulation')
    setUser(null)
  }

  return <AuthContext.Provider value={{ user, login, logout }}>{children}</AuthContext.Provider>
}
