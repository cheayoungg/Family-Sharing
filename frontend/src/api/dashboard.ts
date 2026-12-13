import { authorizedRequest } from '../auth'
import type { Expense } from './expenses'
import type { Schedule } from './schedules'
import type { Task } from './tasks'

export interface Dashboard {
  /** 한국 시간 기준 오늘 (yyyy-MM-dd) */
  date: string
  todaySchedules: Schedule[]
  incompleteTasks: Task[]
  unpaidExpenses: Expense[]
}

export function getDashboard() {
  return authorizedRequest<Dashboard>('/api/dashboard')
}
