import { authorizedRequest } from '../auth'

export interface Assignee {
  id: number
  name: string
}

export interface Schedule {
  id: number
  title: string
  /** 시간대 없는 한국 시간 (yyyy-MM-ddTHH:mm:ss) */
  startTime: string
  endTime: string
  assignee: Assignee | null
  status: 'PLANNED' | 'DONE' | 'CANCELED'
}

export interface Task {
  id: number
  title: string
  assignee: Assignee | null
  isRecurring: boolean
  status: 'TODO' | 'DONE'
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
