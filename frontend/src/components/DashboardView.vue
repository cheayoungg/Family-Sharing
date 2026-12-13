<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ApiError } from '../api/client'
import { getDashboard, type Dashboard } from '../api/dashboard'
import type { Schedule } from '../api/schedules'
import type { Task } from '../api/tasks'
import { getUsers, type User } from '../api/users'
import { logout } from '../auth'
import { formatDate } from '../datetime'
import ScheduleSection from './ScheduleSection.vue'
import TaskSection from './TaskSection.vue'

const dashboard = ref<Dashboard | null>(null)
const errorMessage = ref('')
const loading = ref(false)
/** 일정·할 일 담당자 선택에 쓴다 */
const users = ref<User[]>([])
const usersError = ref('')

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

async function loadUsers() {
  usersError.value = ''
  try {
    users.value = await getUsers()
  } catch (e) {
    usersError.value = e instanceof ApiError ? e.message : '가족 구성원을 불러오지 못했습니다.'
  }
}

function refresh() {
  load()
  if (usersError.value) loadUsers()
}

// 등록·수정·완료된 일정을 반영한다. 서버 목록과 같은 순서(시작 시각, id)를 유지한다
function saveSchedule(schedule: Schedule) {
  if (!dashboard.value) return
  dashboard.value.todaySchedules = [
    ...dashboard.value.todaySchedules.filter((s) => s.id !== schedule.id),
    schedule,
  ].sort((a, b) => a.startTime.localeCompare(b.startTime) || a.id - b.id)
}

function removeSchedule(schedule: Schedule) {
  if (!dashboard.value) return
  dashboard.value.todaySchedules = dashboard.value.todaySchedules.filter((s) => s.id !== schedule.id)
}

function addTask(task: Task) {
  dashboard.value?.incompleteTasks.push(task)
}

// 대시보드는 미완료 할 일만 보여주므로 완료·삭제되면 목록에서 뺀다
function removeTask(task: Task) {
  if (!dashboard.value) return
  dashboard.value.incompleteTasks = dashboard.value.incompleteTasks.filter((t) => t.id !== task.id)
}

onMounted(() => {
  load()
  loadUsers()
})
</script>

<template>
  <main class="dashboard">
    <header>
      <h1>{{ dashboard ? formatDate(dashboard.date) : '대시보드' }}</h1>
      <button type="button" :disabled="loading" @click="refresh">새로고침</button>
      <button type="button" @click="logout">로그아웃</button>
    </header>

    <p v-if="errorMessage" class="alert" role="alert">{{ errorMessage }}</p>
    <p v-else-if="!dashboard">불러오는 중…</p>
    <p v-if="usersError" class="alert" role="alert">담당자 목록: {{ usersError }}</p>

    <div v-if="dashboard" class="sections">
      <ScheduleSection
        :schedules="dashboard.todaySchedules"
        :today="dashboard.date"
        :users="users"
        @saved="saveSchedule"
        @removed="removeSchedule"
      />

      <TaskSection
        :tasks="dashboard.incompleteTasks"
        :users="users"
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
