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

export interface InviteCode {
  id: number
  /** FAMILY-XXXX-XXXX */
  code: string
  maxUses: number
  usedCount: number
}

export interface SignupOwnerResponse {
  id: number
  name: string
  email: string
  role: 'OWNER'
  inviteCode: InviteCode
}

/** 가족장은 시스템에 한 명뿐이다 (이미 있으면 409 OWNER_ALREADY_EXISTS) */
export function signupOwner(body: { name: string; email: string; password: string; familySize: number }) {
  return request<SignupOwnerResponse>('/api/auth/signup-owner', { method: 'POST', body: JSON.stringify(body) })
}

export function signup(body: { name: string; email: string; password: string; inviteCode: string }) {
  return request<{ id: number; name: string; email: string; role: 'MEMBER' }>('/api/auth/signup', {
    method: 'POST',
    body: JSON.stringify(body),
  })
}
