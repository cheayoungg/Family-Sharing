<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ApiError } from '../api/client'
import { getDashboard, type Dashboard, type Schedule } from '../api/dashboard'
import type { Task } from '../api/tasks'
import { logout } from '../auth'
import TaskSection from './TaskSection.vue'

const STATUS_LABEL: Record<Schedule['status'], string> = {
  PLANNED: '예정',
  DONE: '완료',
  CANCELED: '취소',
}

const dashboard = ref<Dashboard | null>(null)
const errorMessage = ref('')
const loading = ref(false)

async function load() {
  errorMessage.value = ''
  loading.value = true
  try {
    dashboard.value = await getDashboard()
  } catch (e) {
    errorMessage.value = e instanceof ApiError ? e.message : '대시보드를 불러오지 못했습니다.'
  } finally {
    loading.value = false
  }
}

// 서버가 한국 시간 문자열을 주므로, 브라우저 시간대로 바뀌지 않게 Date를 거치지 않고 자른다
function formatDate(date: string) {
  return `${Number(date.slice(5, 7))}월 ${Number(date.slice(8, 10))}일`
}

// 전날 시작했거나 다음 날 끝나는 일정은 날짜도 함께 보여준다
function formatTime(dateTime: string, today: string) {
  const time = dateTime.slice(11, 16)
  return dateTime.startsWith(today) ? time : `${formatDate(dateTime)} ${time}`
}

function addTask(task: Task) {
  dashboard.value?.incompleteTasks.push(task)
}

// 대시보드는 미완료 할 일만 보여주므로 완료·삭제되면 목록에서 뺀다
function removeTask(task: Task) {
  if (!dashboard.value) return
  dashboard.value.incompleteTasks = dashboard.value.incompleteTasks.filter((t) => t.id !== task.id)
}

onMounted(load)
</script>

<template>
  <main class="dashboard">
    <header>
      <h1>{{ dashboard ? formatDate(dashboard.date) : '대시보드' }}</h1>
      <button type="button" :disabled="loading" @click="load">새로고침</button>
      <button type="button" @click="logout">로그아웃</button>
    </header>

    <p v-if="errorMessage" class="alert" role="alert">{{ errorMessage }}</p>
    <p v-else-if="!dashboard">불러오는 중…</p>

    <div v-if="dashboard" class="sections">
      <section>
        <h2>오늘 일정 {{ dashboard.todaySchedules.length }}</h2>
        <p v-if="!dashboard.todaySchedules.length">오늘 일정이 없습니다.</p>
        <ul v-else>
          <li v-for="schedule in dashboard.todaySchedules" :key="schedule.id">
            <strong :class="{ canceled: schedule.status === 'CANCELED' }">{{ schedule.title }}</strong>
            <span>
              {{ formatTime(schedule.startTime, dashboard.date) }} –
              {{ formatTime(schedule.endTime, dashboard.date) }}
            </span>
            <span>{{ schedule.assignee?.name ?? '담당자 없음' }} · {{ STATUS_LABEL[schedule.status] }}</span>
          </li>
        </ul>
      </section>

      <TaskSection
        :tasks="dashboard.incompleteTasks"
        @created="addTask"
        @removed="removeTask"
      />

      <section>
        <h2>미납 지출 {{ dashboard.unpaidExpenses.length }}</h2>
        <p v-if="!dashboard.unpaidExpenses.length">미납 지출이 없습니다.</p>
        <ul v-else>
          <li v-for="expense in dashboard.unpaidExpenses" :key="expense.id">
            <strong>{{ expense.category }} {{ expense.amount.toLocaleString('ko-KR') }}원</strong>
            <span :class="{ alert: expense.dueDate < dashboard.date }">
              {{ formatDate(expense.dueDate) }}까지{{ expense.dueDate < dashboard.date ? ' · 기한 지남' : '' }}
            </span>
            <span v-if="expense.memo">{{ expense.memo }}</span>
          </li>
        </ul>
      </section>
    </div>
  </main>
</template>

<style scoped>
.dashboard {
  flex-grow: 1;
  align-self: stretch;
  padding: 32px;
  text-align: left;
}

header {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
  margin-bottom: 24px;
}

h1 {
  flex-grow: 1;
  margin: 0;
  font-size: 32px;
  letter-spacing: -0.5px;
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
}

button:disabled {
  opacity: 0.6;
  cursor: default;
}

.sections {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(min(240px, 100%), 1fr));
  gap: 32px;
}

ul {
  list-style: none;
  margin: 0;
  padding: 0;
}

li {
  display: flex;
  flex-direction: column;
  padding: 12px 0;
  border-top: 1px solid var(--border);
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

.alert {
  color: light-dark(#c62828, #ff8a80);
}

.dashboard > .alert {
  margin-bottom: 16px;
}

@media (max-width: 600px) {
  .dashboard {
    padding: 20px;
  }
}
</style>
