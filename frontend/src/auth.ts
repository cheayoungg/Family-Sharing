import { computed, ref } from 'vue'
import * as authApi from './api/auth'
import { ApiError, request } from './api/client'

const STORAGE_KEY = 'homeproject.auth'

interface Session {
  accessToken: string
  expiresAt: number
}

function loadSession(): Session | null {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? 'null') as Session | null
    if (saved?.accessToken && saved.expiresAt > Date.now()) return saved
  } catch {
    // 저장된 값이 깨졌으면 로그아웃 상태로 시작한다
  }
  localStorage.removeItem(STORAGE_KEY)
  return null
}

const session = ref(loadSession())

export const isLoggedIn = computed(() => session.value !== null)

// 토큰의 payload. 서명 검증은 서버가 하므로 화면 표시(버튼을 보일지 등)에만 쓴다
const claims = computed(() => {
  const payload = session.value?.accessToken.split('.')[1]
  if (!payload) return null
  try {
    return JSON.parse(atob(payload.replace(/-/g, '+').replace(/_/g, '/'))) as { sub?: string; role?: string }
  } catch {
    return null
  }
})

/** 로그인한 사용자 id (토큰의 sub) */
export const currentUserId = computed(() => (claims.value?.sub ? Number(claims.value.sub) : null))

/** 가족장 여부 (토큰의 role) */
export const isOwner = computed(() => claims.value?.role === 'OWNER')

/** 토큰이 거부돼 자동으로 로그아웃된 경우 true. 로그인 화면에서 이유를 안내한다. */
export const sessionExpired = ref(false)

export async function login(email: string, password: string) {
  const { accessToken, expiresIn } = await authApi.login(email, password)
  session.value = { accessToken, expiresAt: Date.now() + expiresIn * 1000 }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(session.value))
  sessionExpired.value = false
}

export function logout() {
  session.value = null
  localStorage.removeItem(STORAGE_KEY)
}

/** 토큰을 붙여 호출한다. 토큰이 만료됐거나 유효하지 않으면(401) 로그아웃시킨다. */
export async function authorizedRequest<T>(path: string, init: RequestInit = {}): Promise<T> {
  const token = session.value?.accessToken
  const headers = new Headers(init.headers)
  if (token) headers.set('Authorization', `Bearer ${token}`)

  try {
    return await request<T>(path, { ...init, headers })
  } catch (e) {
    // 응답을 기다리는 사이 다시 로그인했다면 새 세션은 건드리지 않는다
    if (e instanceof ApiError && e.status === 401 && token && session.value?.accessToken === token) {
      logout()
      sessionExpired.value = true
    }
    throw e
  }
}
