import type { AuthResult } from '../types/auth'
import { api } from './api'

/** Utilisateurs de test du backend (mode dev, CLAUDE.md §10). Aucun mot de passe : faux JWT. */
export const UTILISATEURS_DEV = [
  { id: 'etudiant-dev', libelle: 'Étudiant (simule et décide)' },
  { id: 'enseignant-dev', libelle: 'Enseignant (importe et publie des scénarios)' },
]

export const authService = {
  async login(utilisateur: string, organisation: string): Promise<AuthResult> {
    const { data } = await api.get<{ jeton: string }>('/dev/jetons', { params: { utilisateur, organisation } })
    return { token: data.jeton, user: { name: utilisateur, organisation } }
  },
}
