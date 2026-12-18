export type Role = 'etudiant' | 'professeur'

export interface User {
  name: string
  organisation: string
  role: Role
}

export interface AuthResult {
  token: string
  user: User
}
