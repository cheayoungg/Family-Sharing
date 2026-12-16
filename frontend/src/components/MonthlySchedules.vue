<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ApiError } from '../api/client'
import { getMonthlySchedules, type Schedule } from '../api/schedules'
import { formatDate, formatTime } from '../datetime'

const props = defineProps<{
  today: string
  /** 오늘 일정에서 등록·수정·완료·삭제가 일어날 때마다 바뀐다. 바뀌면 다시 불러온다 */
  version: number
}>()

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

const firstDay = computed(() => `${year.value}-${String(month.value).padStart(2, '0')}-01`)
const isCurrentMonth = computed(() => props.today.startsWith(firstDay.value.slice(0, 7)))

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
    if (request === latestRequest) schedules.value = result
  } catch (e) {
    if (request !== latestRequest) return
    schedules.value = []
    errorMessage.value = e instanceof ApiError ? e.message : '일정을 불러오지 못했습니다.'
  } finally {
    if (request === latestRequest) loading.value = false
  }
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

watch([year, month, () => props.version], load, { immediate: true })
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
            <strong :class="{ canceled: schedule.status === 'CANCELED', done: schedule.status === 'DONE' }">
              {{ schedule.title }}
            </strong>
            <span>
              {{ formatTime(schedule.startTime, group.day) }} – {{ formatTime(schedule.endTime, group.day) }}
              · {{ schedule.assignee?.name ?? '담당자 없음' }} · {{ STATUS_LABEL[schedule.status] }}
            </span>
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
</style>
