export interface User {
  name: string
  email: string
}

export interface AuthResult {
  token: string
  user: User
}