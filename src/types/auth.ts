export interface User {
  name: string
  organisation: string
}

export interface AuthResult {
  token: string
  user: User
}
