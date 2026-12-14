import { authorizedRequest } from '../auth'
import type { Assignee } from './tasks'

export interface SharedNote {
  id: number
  title: string
  content: string
  category: string
  /** 등록 API로는 지정할 수 없어 현재는 항상 null */
  assignee: Assignee | null
  /** 작성 시각. 시간대 없는 한국 시간 (yyyy-MM-ddTHH:mm:ss.SSSSSS, 소수 초 자릿수는 바뀐다) */
  createdAt: string
}

export interface SharedNoteCreateRequest {
  title: string
  content: string
  category: string
}

/** 최신 글이 먼저 온다 */
export function getNotes() {
  return authorizedRequest<SharedNote[]>('/api/notes')
}

export function createNote(body: SharedNoteCreateRequest) {
  return authorizedRequest<SharedNote>('/api/notes', { method: 'POST', body: JSON.stringify(body) })
}

/** 누구나 삭제할 수 있다 */
export function deleteNote(id: number) {
  return authorizedRequest<null>(`/api/notes/${id}`, { method: 'DELETE' })
}
