// 서버는 시간대 없는 한국 시간 문자열(yyyy-MM-ddTHH:mm:ss)을 주고받는다.
// 브라우저 시간대에 따라 값이 바뀌지 않도록, 문자열을 UTC로 취급해 계산한다.

/** 'yyyy-MM-dd' → 'M월 d일' */
export function formatDate(date: string) {
  return `${Number(date.slice(5, 7))}월 ${Number(date.slice(8, 10))}일`
}

/** 시각만 보여주되, 기준 날짜가 아니면 날짜도 붙인다 (전날 시작했거나 다음 날 끝나는 일정) */
export function formatTime(dateTime: string, today: string) {
  const time = dateTime.slice(11, 16)
  return dateTime.startsWith(today) ? time : `${formatDate(dateTime)} ${time}`
}

/** 'yyyy-MM-ddTHH:mm' 에 분을 더한다 */
export function addMinutes(dateTime: string, minutes: number) {
  const date = new Date(`${dateTime.slice(0, 16)}:00Z`)
  return new Date(date.getTime() + minutes * 60_000).toISOString().slice(0, 16)
}

/** 'yyyy-MM-dd' 에 일을 더한다 */
export function addDays(date: string, days: number) {
  return addMinutes(`${date}T00:00`, days * 24 * 60).slice(0, 10)
}

/** 지금 한국 시간 기준 다음 정각 ('yyyy-MM-ddTHH:mm') */
export function nextHourInSeoul() {
  const seoulNow = new Date(Date.now() + 9 * 60 * 60_000).toISOString().slice(0, 13)
  return addMinutes(`${seoulNow}:00`, 60)
}

/** 일정이 [from 0시, to 0시) 구간에 걸치는지. 서버의 오늘·월별 일정 조건과 같다 (from < 종료 && 시작 < to) */
export function overlapsDays(startTime: string, endTime: string, from: string, to: string) {
  return endTime > `${from}T00:00:00` && startTime < `${to}T00:00:00`
}
