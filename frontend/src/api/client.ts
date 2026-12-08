interface ApiResponse<T> {
  success: boolean
  data: T
  error: { code: string; message: string } | null
}

export class ApiError extends Error {
  readonly status: number
  readonly code: string

  constructor(status: number, code: string, message: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

/** 백엔드의 ApiResponse 포맷을 풀어 data만 돌려주고, 실패는 ApiError로 던진다. */
export async function request<T>(path: string, init: RequestInit = {}): Promise<T> {
  const headers = new Headers(init.headers)
  if (init.body) headers.set('Content-Type', 'application/json')

  let response: Response
  try {
    response = await fetch(path, { ...init, headers })
  } catch {
    throw new ApiError(0, 'NETWORK_ERROR', '서버에 연결할 수 없습니다.')
  }

  // 백엔드가 꺼져 있으면 프록시가 JSON이 아닌 오류 응답을 준다
  const body = (await response.json().catch(() => null)) as ApiResponse<T> | null
  if (!response.ok || !body?.success) {
    throw new ApiError(
      response.status,
      body?.error?.code ?? 'UNKNOWN_ERROR',
      body?.error?.message ?? '서버에 연결할 수 없습니다. 잠시 후 다시 시도해 주세요.',
    )
  }
  return body.data
}
