import Keycloak from 'keycloak-js'
import type { Role } from '../types/auth'

/** dev : faux jetons du backend (sans Keycloak). keycloak : vraie connexion (défaut). */
export const MODE_DEV = import.meta.env.VITE_AUTH_MODE === 'dev'

export const keycloak = new Keycloak({
  url: import.meta.env.VITE_KEYCLOAK_URL ?? 'http://localhost:8180',
  realm: import.meta.env.VITE_KEYCLOAK_REALM ?? 'aspen',
  clientId: import.meta.env.VITE_KEYCLOAK_CLIENT ?? 'aspen-front',
})

let initialisation: Promise<boolean> | null = null

/** Initialise Keycloak une seule fois (PKCE S256) ; true si une session existe déjà. */
export function initialiserKeycloak(): Promise<boolean> {
  initialisation ??= keycloak.init({ onLoad: 'check-sso', pkceMethod: 'S256', checkLoginIframe: false })
  return initialisation
}

/** Rôle d'interface déduit du jeton (l'autorisation réelle reste vérifiée par le backend). */
export function roleDuJeton(): Role {
  const roles = keycloak.tokenParsed?.realm_access?.roles ?? []
  return roles.includes('enseignant') ? 'professeur' : 'etudiant'
}
