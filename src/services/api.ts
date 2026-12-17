import axios from 'axios'

export const TOKEN_KEY = 'aspen_token'
export const USER_KEY = 'aspen_user'

/** true = données mock, false = vrai backend Spring Boot */
export const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'

export const api = axios.create({
  baseURL: import.meta.env.VITE_API_URL,
  timeout: 10000,
})

// Ajoute le token JWT à chaque requête
api.interceptors.request.use((config) => {
  const token = localStorage.getItem(TOKEN_KEY)
  if (token) {
    config.headers.Authorization = `Bearer ${token}`
  }
  return config
})

// Si le token est refusé (401), on déconnecte l'utilisateur
api.interceptors.response.use(
  (response) => response,
  (error) => {
    /*const onLoginPage = window.location.pathname.startsWith('/login')
    if (error.response?.status === 401 && !onLoginPage) {*/
        const onAuthPage = ['/login', '/register'].some((p) => window.location.pathname.startsWith(p))
    if (error.response?.status === 401 && !onAuthPage) {
      localStorage.removeItem(TOKEN_KEY)
      localStorage.removeItem(USER_KEY)
      window.location.href = '/login'
    }
    return Promise.reject(error)
  },
)

/** Simule le temps de réponse d'un serveur (mode mock) */
export const delay = (ms = 300) => new Promise((resolve) => setTimeout(resolve, ms))