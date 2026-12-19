import { api } from '../../shared/api/client'

export type Role = 'client' | 'barber' | 'admin'

export interface Profile {
  id: number
  email: string
  role: Role
  full_name: string
  phone: string | null
}

export interface Credentials {
  email: string
  password: string
}

interface Token {
  access_token: string
  expires_in: number
}

export const rolePaths = { client: '/account', barber: '/barber', admin: '/admin' } as const
export const roleLabels = { client: 'Клієнт', barber: 'Барбер', admin: 'Адміністратор' } as const

export async function createSession(credentials: Credentials) {
  const startedAt = Date.now()
  const token = await api<Token>('/auth/login', { method: 'POST', body: credentials })
  const profile = await api<Profile>('/me', { token: token.access_token })

  return {
    token: token.access_token,
    profile,
    expiresAt: startedAt + token.expires_in * 1000,
  }
}

export function register(credentials: Credentials & { full_name: string; phone: string | null }) {
  return api<Profile>('/auth/register', { method: 'POST', body: credentials })
}

export function updateProfile(token: string, profile: Pick<Profile, 'full_name' | 'phone'>) {
  return api<Profile>('/me', { method: 'PATCH', token, body: profile })
}
