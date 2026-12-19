import { createContext, useContext, useEffect, useState } from 'react'
import type { ReactNode } from 'react'

import { ApiError } from '../../shared/api/client'
import { createSession, updateProfile } from './auth-api'
import type { Credentials, Profile } from './auth-api'

type Session = Awaited<ReturnType<typeof createSession>>

interface AuthContextValue {
  profile: Profile | null
  token?: string
  login: (credentials: Credentials) => Promise<Profile>
  logout: () => void
  saveProfile: (profile: Pick<Profile, 'full_name' | 'phone'>) => Promise<Profile>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth() {
  const auth = useContext(AuthContext)
  if (!auth) throw new Error('AuthProvider is missing')
  return auth
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)

  useEffect(() => {
    if (!session) return
    const id = window.setTimeout(() => setSession(null), Math.max(0, session.expiresAt - Date.now()))
    return () => window.clearTimeout(id)
  }, [session])

  async function login(credentials: Credentials) {
    const next = await createSession(credentials)
    setSession(next)
    return next.profile
  }

  async function saveProfile(profile: Pick<Profile, 'full_name' | 'phone'>) {
    if (!session) throw new ApiError(401, 'AUTH_REQUIRED', 'Увійдіть до облікового запису.')
    try {
      const saved = await updateProfile(session.token, profile)
      setSession((current) => current?.token === session.token ? { ...current, profile: saved } : current)
      return saved
    } catch (error) {
      if (error instanceof ApiError && (error.status === 401 || error.code === 'ACCOUNT_INACTIVE')) {
        setSession((current) => current?.token === session.token ? null : current)
      }
      throw error
    }
  }

  return <AuthContext.Provider value={{
    profile: session?.profile ?? null,
    token: session?.token,
    login,
    logout: () => setSession(null),
    saveProfile,
  }}>{children}</AuthContext.Provider>
}
