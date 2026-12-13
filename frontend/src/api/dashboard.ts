import { authorizedRequest } from '../auth'
import type { Schedule } from './schedules'
import type { Task } from './tasks'

export interface Expense {
  id: number
  category: string
  amount: number
  /** yyyy-MM-dd */
  dueDate: string
  paidStatus: boolean
  memo: string | null
}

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
