import { authorizedRequest } from '../auth'

export interface Expense {
  id: number
  category: string
  amount: number
  /** yyyy-MM-dd */
  dueDate: string
  paidStatus: boolean
  memo: string | null
}

export interface ExpenseCreateRequest {
  category: string
  /**
   * 금액. 서버가 BigDecimal로 받으므로 입력한 문자열 그대로 보낸다.
   * 숫자로 바꾸면 자릿수가 큰 금액의 소수점 아래가 반올림될 수 있다
   */
  amount: string
  /** yyyy-MM-dd */
  dueDate: string
  memo: string | null
}

export type ExpenseStatus = 'UNPAID' | 'PAID'

/** 납부 기한, id 순. status를 빼면 납부한 지출까지 전부 준다 */
export function getExpenses(status?: ExpenseStatus) {
  const query = status === undefined ? '' : `?status=${status}`
  return authorizedRequest<Expense[]>(`/api/expenses${query}`)
}

export function createExpense(body: ExpenseCreateRequest) {
  return authorizedRequest<Expense>('/api/expenses', { method: 'POST', body: JSON.stringify(body) })
}

/** 누구나 할 수 있다. 이미 납부된 내역도 그대로 성공한다 */
export function payExpense(id: number) {
  return authorizedRequest<Expense>(`/api/expenses/${id}/pay`, { method: 'PATCH' })
}

/** 누구나 할 수 있다. soft delete라 이후 조회·납부·삭제에서 404가 난다 */
export function deleteExpense(id: number) {
  return authorizedRequest<null>(`/api/expenses/${id}`, { method: 'DELETE' })
}
