import { authorizedRequest } from '../auth'
import type { Assignee } from './tasks'

export interface Schedule {
  id: number
  title: string
  /** 시간대 없는 한국 시간 (yyyy-MM-ddTHH:mm:ss) */
  startTime: string
  endTime: string
  assignee: Assignee | null
  status: 'PLANNED' | 'DONE' | 'CANCELED'
}

export interface ScheduleCreateRequest {
  title: string
  /** yyyy-MM-ddTHH:mm:ss */
  startTime: string
  endTime: string
  assigneeId: number
}

export function createSchedule(body: ScheduleCreateRequest) {
  return authorizedRequest<Schedule>('/api/schedules', { method: 'POST', body: JSON.stringify(body) })
}

/** 담당자 본인만 수정할 수 있다. 보낸 필드만 바뀐다 */
export function updateSchedule(id: number, body: Partial<ScheduleCreateRequest>) {
  return authorizedRequest<Schedule>(`/api/schedules/${id}`, { method: 'PATCH', body: JSON.stringify(body) })
}

/** 누구나 할 수 있다. 취소된 일정이면 409 SCHEDULE_CANCELED */
export function completeSchedule(id: number) {
  return authorizedRequest<Schedule>(`/api/schedules/${id}/complete`, { method: 'PATCH' })
}

/** 담당자 본인만 삭제할 수 있다 (아니면 403 FORBIDDEN) */
export function deleteSchedule(id: number) {
  return authorizedRequest<null>(`/api/schedules/${id}`, { method: 'DELETE' })
}
