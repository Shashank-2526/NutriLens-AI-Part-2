import { useCallback, useMemo, useState, type ReactNode } from 'react'
import {
  IS_MOCK_API,
  clearStoredSession,
  getStoredSession,
  loginUser,
  registerUser,
  saveOAuthSession,
} from '../services/authService'
import type { AuthUser, LoginPayload, RegisterPayload } from '../types/api'
import { AuthContext, type AuthContextValue } from './authContextInstance'

export function AuthProvider({ children }: { children: ReactNode }) {
  const initialSession = getStoredSession()
  const [user, setUser] = useState<AuthUser | null>(initialSession?.user ?? null)
  const [token, setToken] = useState<string | null>(
    initialSession?.token ?? null,
  )

  const login = useCallback(async (payload: LoginPayload) => {
    const result = await loginUser(payload)
    setUser(result.user)
    setToken(result.token)
  }, [])

  const register = useCallback(async (payload: RegisterPayload) => {
    const result = await registerUser(payload)
    setUser(result.user)
    setToken(result.token)
  }, [])

  const completeGoogleLogin = useCallback((oauthUser: AuthUser, oauthToken: string) => {
    saveOAuthSession(oauthUser, oauthToken)
    setUser(oauthUser)
    setToken(oauthToken)
  }, [])

  const logout = useCallback(() => {
    clearStoredSession()
    setUser(null)
    setToken(null)
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(user),
      isMockMode: IS_MOCK_API,
      login,
      register,
      completeGoogleLogin,
      logout,
    }),
    [user, token, login, register, completeGoogleLogin, logout],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
