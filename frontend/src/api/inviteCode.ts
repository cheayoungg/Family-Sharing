import { authorizedRequest } from '../auth'
import type { InviteCode } from './auth'

/** 내가 발급한 초대코드. 가족장만 볼 수 있다 (구성원은 403 FORBIDDEN) */
export function getMyInviteCode() {
  return authorizedRequest<InviteCode>('/api/invite-code')
}

/** 초대코드 사용 한도를 늘린다. 코드를 발급한 가족장만 할 수 있다 (아니면 403 FORBIDDEN) */
export function increaseMaxUses(id: number, additionalSlots: number) {
  return authorizedRequest<InviteCode>(`/api/invite-code/${id}/increase-max-uses`, {
    method: 'PATCH',
    body: JSON.stringify({ additionalSlots }),
  })
}
