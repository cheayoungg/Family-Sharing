import { authorizedRequest } from '../auth'

export interface Assignee {
  id: number
  name: string
}

export interface Task {
  id: number
  title: string
  assignee: Assignee | null
  isRecurring: boolean
  status: 'TODO' | 'DONE'
}

export interface TaskCreateRequest {
  title: string
  assigneeId: number
  isRecurring: boolean
}

/** 등록 순. assigneeId를 빼면 전체, 완료된 할 일도 들어 있다 */
export function getTasks(assigneeId?: number) {
  const query = assigneeId === undefined ? '' : `?assigneeId=${assigneeId}`
  return authorizedRequest<Task[]>(`/api/tasks${query}`)
}

export function createTask(body: TaskCreateRequest) {
  return authorizedRequest<Task>('/api/tasks', { method: 'POST', body: JSON.stringify(body) })
}

export function completeTask(id: number) {
  return authorizedRequest<Task>(`/api/tasks/${id}/complete`, { method: 'PATCH' })
}

/** 담당자 본인만 삭제할 수 있다 (아니면 403 FORBIDDEN) */
export function deleteTask(id: number) {
  return authorizedRequest<null>(`/api/tasks/${id}`, { method: 'DELETE' })
}
