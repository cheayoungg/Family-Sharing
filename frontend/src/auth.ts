import { computed, ref } from 'vue'
import * as authApi from './api/auth'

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

export async function login(email: string, password: string) {
  const { accessToken, expiresIn } = await authApi.login(email, password)
  session.value = { accessToken, expiresAt: Date.now() + expiresIn * 1000 }
  localStorage.setItem(STORAGE_KEY, JSON.stringify(session.value))
}

export function logout() {
  session.value = null
  localStorage.removeItem(STORAGE_KEY)
}
