import { authorizedRequest } from '../auth'
import type { Assignee, Task } from './tasks'

export interface Schedule {
  id: number
  title: string
  /** 시간대 없는 한국 시간 (yyyy-MM-ddTHH:mm:ss) */
  startTime: string
  endTime: string
  assignee: Assignee | null
  status: 'PLANNED' | 'DONE' | 'CANCELED'
}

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
