import axios, { AxiosError } from 'axios'
import { keycloak, MODE_DEV } from './keycloak'

export const TOKEN_KEY = 'aspen_token'
export const USER_KEY = 'aspen_user'

export const api = axios.create({ baseURL: '/api/v1', timeout: 15000 })

api.interceptors.request.use(async (config) => {
  let token: string | null | undefined
  if (MODE_DEV) {
    token = localStorage.getItem(TOKEN_KEY)
  } else {
    // Renouvelle le jeton s'il expire dans moins de 30 s.
    await keycloak.updateToken(30).catch(() => keycloak.login())
    token = keycloak.token
  }
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401 && !window.location.pathname.startsWith('/login')) {
      localStorage.removeItem(TOKEN_KEY)
      localStorage.removeItem(USER_KEY)
      if (MODE_DEV) window.location.href = '/login'
      else void keycloak.login()
    }
    return Promise.reject(error)
  },
)

const MESSAGES: Record<number, string> = {
  403: "Tu n'as pas la permission pour cette action.",
  404: 'Introuvable.',
  409: "L'état a changé ou l'action n'est pas possible maintenant. Recharge la page.",
  410: 'La proposition a expiré. Refais ta demande.',
  422: 'Décision refusée par le backend.',
  429: "Quota de requêtes IA dépassé (10 par heure). Réessaie plus tard.",
  503: 'IA indisponible. Choisis une décision suggérée.',
}

/** Message lisible pour l'étudiant à partir d'une erreur HTTP du backend. */
export function messageErreur(err: unknown): string {
  if (err instanceof AxiosError) {
    const statut = err.response?.status
    const detail = err.response?.data?.detail ?? err.response?.data?.message
    // Annuaire de la classe indisponible : on n'accuse pas l'IA.
    if (statut === 503 && detail && /annuaire/i.test(detail)) return detail
    if (statut && MESSAGES[statut]) return detail ? `${MESSAGES[statut]} (${detail})` : MESSAGES[statut]
    if (!err.response) return 'Backend injoignable.'
    return detail ?? `Erreur ${statut}.`
  }
  return err instanceof Error ? err.message : 'Erreur inconnue.'
}
