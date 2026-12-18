import { useEffect, useState, type ReactNode } from 'react'
import { TOKEN_KEY, USER_KEY } from '../services/api'
import { authService } from '../services/authService'
import { initialiserKeycloak, keycloak, MODE_DEV, roleDuJeton } from '../services/keycloak'
import type { Role, User } from '../types/auth'
import { AuthContext } from './auth-context'

function utilisateurDev(): User | null {
  try {
    const raw = localStorage.getItem(USER_KEY)
    const u = raw ? (JSON.parse(raw) as User) : null
    return u?.role ? u : null
  } catch {
    return null
  }
}

function utilisateurKeycloak(): User | null {
  if (!keycloak.authenticated || !keycloak.tokenParsed) return null
  const t = keycloak.tokenParsed
  return {
    name: String(t.preferred_username ?? t.sub ?? ''),
    organisation: String(t.organization_id ?? ''),
    role: roleDuJeton(),
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(MODE_DEV ? utilisateurDev : null)
  const [pret, setPret] = useState(MODE_DEV)

  useEffect(() => {
    if (MODE_DEV) return
    initialiserKeycloak()
      .then(() => setUser(utilisateurKeycloak()))
      .catch(() => setUser(null))
      .finally(() => setPret(true))
  }, [])

  const login = async (role: Role, organisation = 'classe-dev') => {
    if (MODE_DEV) {
      const result = await authService.login(role, organisation)
      localStorage.setItem(TOKEN_KEY, result.token)
      localStorage.setItem(USER_KEY, JSON.stringify(result.user))
      setUser(result.user)
      return
    }
    await keycloak.login({ redirectUri: `${window.location.origin}/${role}` })
  }

  const logout = () => {
    if (MODE_DEV) {
      localStorage.removeItem(TOKEN_KEY)
      localStorage.removeItem(USER_KEY)
      setUser(null)
      return
    }
    void keycloak.logout({ redirectUri: `${window.location.origin}/login` })
  }

  return <AuthContext.Provider value={{ user, pret, login, logout }}>{children}</AuthContext.Provider>
}
