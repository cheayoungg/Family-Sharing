import { request } from './client'

export interface LoginResponse {
  accessToken: string
  tokenType: string
  /** 만료까지 남은 시간(초) */
  expiresIn: number
}

export function login(email: string, password: string) {
  return request<LoginResponse>('/api/auth/login', {
    method: 'POST',
    body: JSON.stringify({ email, password }),
  })
}
