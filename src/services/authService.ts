

import type { AuthResult } from '../types/auth'
import { api, delay, USE_MOCK } from './api'

// Mode démonstration : les comptes sont gardés dans le navigateur (localStorage).
// Le mot de passe n'est jamais stocké en clair, seulement son empreinte SHA-256.
// En production, c'est le backend Spring Boot qui gère les comptes (mots de passe hachés avec bcrypt).
const USERS_KEY = 'aspen_users'

export const DEMO_EMAIL = 'demo@aspen.fr'
export const DEMO_PASSWORD = 'Demo1234!'

interface StoredUser {
  name: string
  email: string
  hash: string
}

async function sha256(text: string): Promise<string> {
  const buffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(buffer))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('')
}

async function loadUsers(): Promise<StoredUser[]> {
  let users: StoredUser[] = []
  try {
    const raw = localStorage.getItem(USERS_KEY)
    if (raw) users = JSON.parse(raw) as StoredUser[]
  } catch {
    users = []
  }
  if (!users.some((u) => u.email === DEMO_EMAIL)) {
    users.push({ name: 'Compte démo', email: DEMO_EMAIL, hash: await sha256(DEMO_PASSWORD) })
    localStorage.setItem(USERS_KEY, JSON.stringify(users))
  }
  return users
}

export const authService = {
  async login(email: string, password: string): Promise<AuthResult> {
    if (USE_MOCK) {
      await delay(400)
      const users = await loadUsers()
      const hash = await sha256(password)
      const found = users.find((u) => u.email === email.trim().toLowerCase() && u.hash === hash)
      if (!found) throw new Error('Email ou mot de passe incorrect.')
      return { token: 'mock-token', user: { name: found.name, email: found.email } }
    }
    // Contrat à convenir avec le backend : POST /auth/login -> { token, user }
    const { data } = await api.post<AuthResult>('/auth/login', { email, password })
    return data
  },

  async register(name: string, email: string, password: string): Promise<AuthResult> {
    if (USE_MOCK) {
      await delay(500)
      const cleanEmail = email.trim().toLowerCase()
      if (!/^\S+@\S+\.\S+$/.test(cleanEmail)) throw new Error('Adresse email invalide.')
      if (password.length < 8) throw new Error('Le mot de passe doit contenir au moins 8 caractères.')
      const users = await loadUsers()
      if (users.some((u) => u.email === cleanEmail)) throw new Error('Un compte existe déjà avec cet email.')
      users.push({ name, email: cleanEmail, hash: await sha256(password) })
      localStorage.setItem(USERS_KEY, JSON.stringify(users))
      return { token: 'mock-token', user: { name, email: cleanEmail } }
    }
    // Contrat à convenir avec le backend : POST /auth/register -> { token, user } (409 si l'email existe)
    const { data } = await api.post<AuthResult>('/auth/register', { name, email, password })
    return data
  },
}