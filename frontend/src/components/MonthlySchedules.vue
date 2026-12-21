<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ApiError } from '../api/client'
import {
  completeSchedule,
  deleteSchedule,
  getMonthlySchedules,
  getSchedule,
  updateSchedule,
  type Schedule,
  type ScheduleCreateRequest,
} from '../api/schedules'
import type { User } from '../api/users'
import { currentUserId } from '../auth'
import { formatDate, formatTime, overlapsDays } from '../datetime'
import ScheduleForm from './ScheduleForm.vue'

const props = defineProps<{
  today: string
  /** 수정 폼의 담당자 선택에 쓴다 */
  users: User[]
  /** 일정이 등록·수정·완료·삭제될 때마다 바뀐다. 바뀌면 다시 불러온다 */
  version: number
}>()
// 대시보드가 오늘 일정에 반영할 수 있게 알린다
const emit = defineEmits<{ saved: [schedule: Schedule]; removed: [schedule: Schedule] }>()

const STATUS_LABEL: Record<Schedule['status'], string> = {
  PLANNED: '예정',
  DONE: '완료',
  CANCELED: '취소',
}
const WEEKDAYS = ['일', '월', '화', '수', '목', '금', '토']

const year = ref(Number(props.today.slice(0, 4)))
const month = ref(Number(props.today.slice(5, 7)))
const schedules = ref<Schedule[]>([])
const loading = ref(false)
const errorMessage = ref('')
/** 달을 빠르게 넘기면 응답 순서가 뒤바뀔 수 있어, 마지막 요청의 응답만 반영한다 */
let latestRequest = 0

/** 상세를 펼친 일정 id. 한 번에 하나만 연다 */
const openId = ref<number | null>(null)
const detail = ref<Schedule | null>(null)
const detailLoading = ref(false)
const detailError = ref('')
let latestDetailRequest = 0
/** 상세 패널에서 수정 폼을 열었는지 */
const editing = ref(false)
/** 완료·삭제 요청을 보내는 중. 중복 클릭을 막는다 */
const acting = ref(false)
const actionError = ref('')
/** 삭제했거나 다른 달로 옮겨 목록에서 빠진 일정에 대한 안내 */
const notice = ref('')

const firstDay = computed(() => `${year.value}-${String(month.value).padStart(2, '0')}-01`)
const isCurrentMonth = computed(() => props.today.startsWith(firstDay.value.slice(0, 7)))
const nextFirstDay = computed(() =>
  month.value === 12 ? `${year.value + 1}-01-01` : `${year.value}-${String(month.value + 1).padStart(2, '0')}-01`,
)

function inThisMonth(schedule: Schedule) {
  return overlapsDays(schedule.startTime, schedule.endTime, firstDay.value, nextFirstDay.value)
}

function isMine(schedule: Schedule) {
  return schedule.assignee?.id === currentUserId.value
}

function weekday(date: string) {
  return WEEKDAYS[new Date(`${date}T00:00:00Z`).getUTCDay()]
}

// 서버는 이 달에 걸친 일정을 모두 준다. 지난달에 시작한 일정은 이 달 1일에 묶는다
const groups = computed(() => {
  const byDay = new Map<string, Schedule[]>()
  for (const schedule of schedules.value) {
    const start = schedule.startTime.slice(0, 10)
    const day = start < firstDay.value ? firstDay.value : start
    byDay.set(day, [...(byDay.get(day) ?? []), schedule])
  }
  return [...byDay].sort(([a], [b]) => a.localeCompare(b)).map(([day, items]) => ({ day, items }))
})

async function load() {
  const request = ++latestRequest
  loading.value = true
  errorMessage.value = ''
  try {
    const result = await getMonthlySchedules(year.value, month.value)
    if (request !== latestRequest) return
    schedules.value = result
    // 펼쳐 둔 일정이 목록에서 빠졌으면 (다른 달로 옮겨졌거나 삭제됨) 상세도 닫는다
    if (openId.value !== null && !result.some((s) => s.id === openId.value)) closeDetail()
  } catch (e) {
    if (request !== latestRequest) return
    schedules.value = []
    errorMessage.value = e instanceof ApiError ? e.message : '일정을 불러오지 못했습니다.'
  } finally {
    if (request === latestRequest) loading.value = false
  }
}

/** 'yyyy-MM-ddTHH:mm:ss' → '2026년 12월 25일 (금) 18:00' */
function formatFull(dateTime: string) {
  const date = dateTime.slice(0, 10)
  return `${date.slice(0, 4)}년 ${formatDate(date)} (${weekday(date)}) ${dateTime.slice(11, 16)}`
}

function formatDuration(start: string, end: string) {
  const minutes = Math.round((Date.parse(`${end.slice(0, 19)}Z`) - Date.parse(`${start.slice(0, 19)}Z`)) / 60_000)
  const days = Math.floor(minutes / 1440)
  const hours = Math.floor((minutes % 1440) / 60)
  const rest = minutes % 60
  const parts = [days && `${days}일`, hours && `${hours}시간`, rest && `${rest}분`].filter(Boolean)
  return parts.length ? parts.join(' ') : '0분'
}

function closeDetail() {
  latestDetailRequest++
  openId.value = null
  detail.value = null
  detailError.value = ''
  detailLoading.value = false
  editing.value = false
  actionError.value = ''
}

/** 그사이 다른 곳에서 삭제된 일정. 상세를 닫고 목록과 오늘 일정에서 뺀다 */
function forget(schedule: Schedule) {
  closeDetail()
  detailError.value = '이미 삭제된 일정입니다.'
  schedules.value = schedules.value.filter((s) => s.id !== schedule.id)
  emit('removed', schedule)
}

function applyUpdate(schedule: Schedule) {
  detail.value = schedule
  schedules.value = schedules.value.map((s) => (s.id === schedule.id ? schedule : s))
}

async function act(schedule: Schedule, action: () => Promise<void>, failMessage: string) {
  if (acting.value) return
  acting.value = true
  actionError.value = ''
  notice.value = ''
  try {
    await action()
  } catch (e) {
    if (e instanceof ApiError && e.code === 'SCHEDULE_NOT_FOUND') return forget(schedule)
    actionError.value = e instanceof ApiError ? e.message : failMessage
    // 그사이 다른 곳에서 바뀌어 거절됐을 수 있으니 (예: 취소됨) 최신 상태를 다시 받아 온다
    if (e instanceof ApiError) loadDetail(schedule.id)
  } finally {
    acting.value = false
  }
}

function complete(schedule: Schedule) {
  return act(
    schedule,
    async () => {
      const done = await completeSchedule(schedule.id)
      applyUpdate(done)
      emit('saved', done)
    },
    '완료 처리하지 못했습니다.',
  )
}

function remove(schedule: Schedule) {
  if (!confirm(`'${schedule.title}' 일정을 삭제할까요?`)) return
  return act(
    schedule,
    async () => {
      await deleteSchedule(schedule.id)
      closeDetail()
      schedules.value = schedules.value.filter((s) => s.id !== schedule.id)
      notice.value = `'${schedule.title}' 일정을 삭제했습니다.`
      emit('removed', schedule)
    },
    '삭제하지 못했습니다.',
  )
}

function toRequest(schedule: Schedule): ScheduleCreateRequest {
  return {
    title: schedule.title,
    startTime: schedule.startTime,
    endTime: schedule.endTime,
    assigneeId: schedule.assignee?.id ?? 0,
  }
}

// ScheduleForm이 던진 오류를 폼에 보여주므로, 삭제된 경우만 여기서 처리하고 나머지는 다시 던진다
async function save(original: Schedule, body: ScheduleCreateRequest) {
  notice.value = ''
  let schedule: Schedule
  try {
    schedule = await updateSchedule(original.id, body)
  } catch (e) {
    if (e instanceof ApiError && e.code === 'SCHEDULE_NOT_FOUND') return forget(original)
    throw e
  }
  editing.value = false
  if (inThisMonth(schedule)) {
    applyUpdate(schedule)
  } else {
    closeDetail()
    schedules.value = schedules.value.filter((s) => s.id !== schedule.id)
    notice.value = `'${schedule.title}' 일정을 ${schedule.startTime.slice(0, 4)}년 ${formatDate(schedule.startTime)}로 옮겼습니다.`
  }
  emit('saved', schedule)
}

// 목록은 불러온 뒤 바뀌었을 수 있어, 펼칠 때마다 서버에서 그 일정을 새로 받아 온다
async function loadDetail(id: number) {
  const request = ++latestDetailRequest
  detailLoading.value = true
  detailError.value = ''
  try {
    const schedule = await getSchedule(id)
    if (request !== latestDetailRequest) return
    detail.value = schedule
    // 목록에도 최신 내용을 반영한다
    schedules.value = schedules.value.map((s) => (s.id === id ? schedule : s))
  } catch (e) {
    if (request !== latestDetailRequest) return
    detail.value = null
    if (e instanceof ApiError && e.code === 'SCHEDULE_NOT_FOUND') {
      detailError.value = '이미 삭제된 일정입니다.'
      // 그사이 삭제됐으니 목록에서도 뺀다
      schedules.value = schedules.value.filter((s) => s.id !== id)
      openId.value = null
    } else {
      detailError.value = e instanceof ApiError ? e.message : '일정을 불러오지 못했습니다.'
    }
  } finally {
    if (request === latestDetailRequest) detailLoading.value = false
  }
}

function toggle(schedule: Schedule) {
  notice.value = ''
  if (openId.value === schedule.id) return closeDetail()
  closeDetail()
  openId.value = schedule.id
  loadDetail(schedule.id)
}

function move(months: number) {
  const index = year.value * 12 + (month.value - 1) + months
  year.value = Math.floor(index / 12)
  month.value = (index % 12) + 1
}

function goToday() {
  year.value = Number(props.today.slice(0, 4))
  month.value = Number(props.today.slice(5, 7))
}

watch([year, month], () => {
  closeDetail()
  notice.value = ''
})
watch([year, month, () => props.version], load, { immediate: true })
// 오늘 일정에서 바뀌면 펼쳐 둔 상세도 새로 받아 온다
watch(
  () => props.version,
  () => {
    if (openId.value !== null) loadDetail(openId.value)
  },
)
</script>

<template>
  <section :aria-busy="loading">
    <div class="heading">
      <h2>{{ year }}년 {{ month }}월 일정</h2>
      <div class="nav">
        <button type="button" aria-label="이전 달" @click="move(-1)">‹</button>
        <button v-if="!isCurrentMonth" type="button" @click="goToday">이번 달</button>
        <button type="button" aria-label="다음 달" @click="move(1)">›</button>
      </div>
    </div>

    <!-- 상세를 열다가 삭제된 것을 알게 된 경우. 그 일정은 목록에서 빠졌으므로 여기서 알린다 -->
    <p v-if="detailError && openId === null" class="alert" role="alert">{{ detailError }}</p>
    <p v-if="notice" class="notice" role="status">{{ notice }}</p>

    <p v-if="errorMessage" class="alert" role="alert">
      {{ errorMessage }}
      <button type="button" @click="load">다시 시도</button>
    </p>
    <p v-else-if="loading && !schedules.length">불러오는 중…</p>
    <p v-else-if="!schedules.length">이 달 일정이 없습니다.</p>

    <ol v-else class="days">
      <li v-for="group in groups" :key="group.day">
        <h3 :class="{ today: group.day === today }">
          {{ formatDate(group.day) }} ({{ weekday(group.day) }}){{ group.day === today ? ' · 오늘' : '' }}
        </h3>
        <ul>
          <li v-for="schedule in group.items" :key="schedule.id">
            <button
              type="button"
              class="item"
              :aria-expanded="openId === schedule.id"
              :aria-controls="`schedule-detail-${schedule.id}`"
              @click="toggle(schedule)"
            >
              <strong :class="{ canceled: schedule.status === 'CANCELED', done: schedule.status === 'DONE' }">
                {{ schedule.title }}
              </strong>
              <span>
                {{ formatTime(schedule.startTime, group.day) }} – {{ formatTime(schedule.endTime, group.day) }}
                · {{ schedule.assignee?.name ?? '담당자 없음' }} · {{ STATUS_LABEL[schedule.status] }}
              </span>
            </button>

            <div v-if="openId === schedule.id" :id="`schedule-detail-${schedule.id}`" class="detail" :aria-busy="detailLoading">
              <p v-if="detailError" class="alert" role="alert">
                {{ detailError }}
                <button type="button" @click="loadDetail(schedule.id)">다시 시도</button>
              </p>
              <p v-else-if="!detail">불러오는 중…</p>
              <ScheduleForm
                v-else-if="editing"
                :users="users"
                :initial="toRequest(detail)"
                submit-label="저장"
                :save="(body) => save(detail!, body)"
                @cancel="editing = false"
              />
              <dl v-else>
                <dt>제목</dt>
                <dd>{{ detail.title }}</dd>
                <dt>시작</dt>
                <dd>{{ formatFull(detail.startTime) }}</dd>
                <dt>종료</dt>
                <dd>{{ formatFull(detail.endTime) }}</dd>
                <dt>소요</dt>
                <dd>{{ formatDuration(detail.startTime, detail.endTime) }}</dd>
                <dt>담당자</dt>
                <dd>{{ detail.assignee?.name ?? '담당자 없음' }}</dd>
                <dt>상태</dt>
                <dd>{{ STATUS_LABEL[detail.status] }}</dd>
              </dl>

              <template v-if="detail && !editing">
                <p v-if="actionError" class="alert action-error" role="alert">{{ actionError }}</p>
                <div v-if="detail.status === 'PLANNED' || isMine(detail)" class="actions">
                  <button v-if="detail.status === 'PLANNED'" type="button" :disabled="acting" @click="complete(detail)">
                    완료
                  </button>
                  <!-- 수정·삭제는 담당자 본인만 할 수 있다 -->
                  <template v-if="isMine(detail)">
                    <button type="button" :disabled="acting" @click="editing = true">수정</button>
                    <button type="button" class="danger" :disabled="acting" @click="remove(detail)">삭제</button>
                  </template>
                </div>
              </template>
            </div>
          </li>
        </ul>
      </li>
    </ol>
  </section>
</template>

<style scoped>
section {
  margin-top: 32px;
}

.heading {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.nav {
  display: flex;
  gap: 8px;
}

button {
  font: inherit;
  font-size: 15px;
  padding: 6px 12px;
  color: var(--text-h);
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 6px;
  cursor: pointer;
  white-space: nowrap;
}

ol,
ul {
  list-style: none;
  margin: 0;
  padding: 0;
}

.days > li {
  padding: 12px 0;
  border-top: 1px solid var(--border);
}

h3 {
  margin: 0 0 6px;
  font-size: 15px;
  font-weight: 600;
  color: var(--text-h);
}

h3.today {
  color: var(--accent);
}

ul li {
  display: flex;
  flex-direction: column;
  padding: 4px 0;
  font-size: 15px;
  overflow-wrap: anywhere;
}

strong {
  color: var(--text-h);
  font-weight: 500;
}

.canceled {
  text-decoration: line-through;
}

.done {
  color: var(--text);
}

.alert {
  color: light-dark(#c62828, #ff8a80);
  font-size: 15px;
}

.alert button {
  margin-left: 8px;
}

/* 일정 한 줄 전체를 눌러 상세를 펼친다. 버튼처럼 보이지 않게 모양을 지운다 */
.item {
  display: flex;
  flex-direction: column;
  align-items: flex-start;
  margin: 0 -8px;
  width: calc(100% + 16px);
  padding: 4px 8px;
  text-align: left;
  color: var(--text);
  background: none;
  border: none;
  border-radius: 6px;
}

.item:hover,
.item[aria-expanded='true'] {
  background: var(--code-bg);
}

.detail {
  margin: 4px 0 8px;
  padding: 8px 12px;
  border-left: 2px solid var(--accent);
}

.detail p {
  margin: 0;
}

.actions {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  margin-top: 12px;
}

.action-error {
  margin-top: 12px;
}

button:disabled {
  opacity: 0.6;
  cursor: default;
}

.danger {
  color: light-dark(#c62828, #ff8a80);
}

.notice {
  color: var(--accent);
  font-size: 15px;
}

dl {
  display: grid;
  grid-template-columns: max-content 1fr;
  gap: 4px 12px;
  margin: 0;
}

dt {
  color: var(--text);
}

dd {
  margin: 0;
  color: var(--text-h);
}
</style>
