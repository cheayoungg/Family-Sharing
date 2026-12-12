import { authorizedRequest } from '../auth'

export interface User {
  id: number
  name: string
  role: 'OWNER' | 'MEMBER'
}

export function getUsers() {
  return authorizedRequest<User[]>('/api/users')
}
