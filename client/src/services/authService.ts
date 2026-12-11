import type {
  AuthResult,
  AuthUser,
  LoginPayload,
  RegisterPayload,
} from '../types/api'
import {
  createMockPasswordCredential,
  isMockApiEnabled,
  sanitizeMockUsers,
  type StoredMockUser,
  verifyMockPassword,
} from '../utils/mockAuthSecurity'
import { apiClient, getApiErrorMessage } from './apiClient'

const MOCK_USERS_KEY = 'nutrilens_mock_users'
const AUTH_SESSION_KEY = 'nutrilens_auth_session'
const DEMO_EMAIL = 'demo@nutrilens.ai'
const DEMO_PASSWORD = 'Password123'

/**
 * Mock mode requires VITE_USE_MOCK_API=true and is disabled in production builds.
 */
export const IS_MOCK_API = isMockApiEnabled(
  import.meta.env.MODE,
  import.meta.env.VITE_USE_MOCK_API,
)

interface StoredSession {
  user: AuthUser
  token: string | null
  isMock: boolean
}

function readMockUsers(): StoredMockUser[] {
  try {
    const raw = sessionStorage.getItem(MOCK_USERS_KEY)
    if (!raw) return []
    const parsed: unknown = JSON.parse(raw)
    const users = sanitizeMockUsers(parsed)
    if (JSON.stringify(parsed) !== JSON.stringify(users)) {
      writeMockUsers(users)
    }
    return users
  } catch {
    return []
  }
}

function writeMockUsers(users: StoredMockUser[]) {
  sessionStorage.setItem(MOCK_USERS_KEY, JSON.stringify(users))
}

function saveSession(session: StoredSession) {
  sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session))
}

export function getStoredSession(): StoredSession | null {
  try {
    const raw = sessionStorage.getItem(AUTH_SESSION_KEY)
    if (!raw) return null
    const parsed = JSON.parse(raw) as Partial<StoredSession>
    if (parsed.user?.id && parsed.user?.name && parsed.user?.email) {
      return {
        user: parsed.user,
        token: parsed.token ?? null,
        isMock: Boolean(parsed.isMock),
      }
    }
    return null
  } catch {
    return null
  }
}

export function clearStoredSession() {
  sessionStorage.removeItem(AUTH_SESSION_KEY)
}

export async function registerUser(
  payload: RegisterPayload,
): Promise<AuthResult> {
  if (IS_MOCK_API) {
    await new Promise((resolve) => setTimeout(resolve, 300))
    const normalizedEmail = payload.email.trim().toLowerCase()
    const users = readMockUsers()

    if (
      normalizedEmail === DEMO_EMAIL ||
      users.some((u) => u.email === normalizedEmail)
    ) {
      throw new Error('An account with this email already exists.')
    }

    const credential = await createMockPasswordCredential(payload.password)
    const newUser: StoredMockUser = {
      id: `mock-user-${Date.now()}`,
      name: payload.name.trim(),
      email: normalizedEmail,
      ...credential,
    }

    writeMockUsers([...users, newUser])
    const publicUser: AuthUser = {
      id: newUser.id,
      name: newUser.name,
      email: newUser.email,
    }
    saveSession({ user: publicUser, token: null, isMock: true })
    return { user: publicUser, token: null, isMock: true }
  }

  try {
    const { data } = await apiClient.post<{
      success: boolean
      data: { token: string; user: AuthUser }
    }>('/auth/register', payload)
    const result: AuthResult = {
      user: data.data.user,
      token: data.data.token,
      isMock: false,
    }
    saveSession(result)
    return result
  } catch (error) {
    throw new Error(getApiErrorMessage(error))
  }
}

export async function loginUser(payload: LoginPayload): Promise<AuthResult> {
  if (IS_MOCK_API) {
    await new Promise((resolve) => setTimeout(resolve, 250))
    const normalizedEmail = payload.email.trim().toLowerCase()
    const users = readMockUsers()
    const match = users.find((u) => u.email === normalizedEmail)
    const validPassword = match
      ? await verifyMockPassword(
          payload.password,
          match.passwordSalt,
          match.passwordHash,
        )
      : normalizedEmail === DEMO_EMAIL && payload.password === DEMO_PASSWORD

    if (!validPassword) {
      throw new Error('Invalid email or password.')
    }

    const publicUser: AuthUser = {
      id: match?.id ?? 'mock-user-demo-1',
      name: match?.name ?? 'Aarav Sharma',
      email: match?.email ?? DEMO_EMAIL,
    }
    saveSession({ user: publicUser, token: null, isMock: true })
    return { user: publicUser, token: null, isMock: true }
  }

  try {
    const { data } = await apiClient.post<{
      success: boolean
      data: { token: string; user: AuthUser }
    }>('/auth/login', payload)
    const result: AuthResult = {
      user: data.data.user,
      token: data.data.token,
      isMock: false,
    }
    saveSession(result)
    return result
  } catch (error) {
    throw new Error(getApiErrorMessage(error))
  }
}

export function saveOAuthSession(user: AuthUser, token: string): void {
  saveSession({ user, token, isMock: false })
}

export function getGoogleAuthUrl(): string {
  const base = import.meta.env.VITE_API_BASE_URL ?? '/api'
  return `${base.replace(/\/$/, '')}/auth/google`
}
