import type { AuthResult, Role } from '../types/auth'
import { api } from './api'

/** Utilisateurs de test du backend (mode dev, CLAUDE.md §10) : faux JWT, sans mot de passe. */
export const COMPTES_DEV: Record<Role, string> = {
  etudiant: 'etudiant-dev',
  professeur: 'enseignant-dev',
}

export const authService = {
  async login(role: Role, organisation: string): Promise<AuthResult> {
    const utilisateur = COMPTES_DEV[role]
    const { data } = await api.get<{ jeton: string }>('/dev/jetons', { params: { utilisateur, organisation } })
    return { token: data.jeton, user: { name: utilisateur, organisation, role } }
  },
}
