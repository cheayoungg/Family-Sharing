<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { ApiError } from '../api/client'
import { getDashboard, type Dashboard } from '../api/dashboard'
import type { Expense } from '../api/expenses'
import { getNotes, type SharedNote } from '../api/notes'
import type { Schedule } from '../api/schedules'
import type { Task } from '../api/tasks'
import { getUsers, type User } from '../api/users'
import { isOwner, logout } from '../auth'
import { addDays, formatDate, overlapsDays } from '../datetime'
import AllExpenses from './AllExpenses.vue'
import AllTasks from './AllTasks.vue'
import ExpenseSection from './ExpenseSection.vue'
import InviteCodePanel from './InviteCodePanel.vue'
import MonthlySchedules from './MonthlySchedules.vue'
import NoteSection from './NoteSection.vue'
import ScheduleSection from './ScheduleSection.vue'
import TaskSection from './TaskSection.vue'

const dashboard = ref<Dashboard | null>(null)
const errorMessage = ref('')
const loading = ref(false)
/** 가족장이 초대코드를 다시 볼 때 연다. 열 때마다 새로 불러와 가입 인원을 최신으로 보여준다 */
const inviteOpen = ref(false)
/** 일정·할 일 담당자 선택에 쓴다 */
const users = ref<User[]>([])
const usersError = ref('')
// 공유사항은 대시보드 API에 없어 따로 불러온다
const notes = ref<SharedNote[]>([])
const notesError = ref('')
/** 공유사항 분류 필터. null이면 전체 */
const noteCategory = ref<string | null>(null)
/** 필터에 보여줄 분류. 걸러진 목록으로는 다른 분류를 알 수 없어, 전체를 불러올 때만 새로 만든다 */
const noteCategories = ref<string[]>([])
/** 필터를 빠르게 바꾸면 응답 순서가 뒤바뀔 수 있어, 마지막 요청의 응답만 반영한다 */
let latestNotesRequest = 0
/** 일정이 바뀌거나 새로고침할 때 올려서 월별 일정을 다시 불러오게 한다 */
const scheduleVersion = ref(0)
/** 할 일이 바뀌거나 새로고침할 때 올려서 할 일 전체 목록을 다시 불러오게 한다 */
const taskVersion = ref(0)
/** 지출이 바뀌거나 새로고침할 때 올려서 지출 전체 목록을 다시 불러오게 한다 */
const expenseVersion = ref(0)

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

async function loadNotes() {
  const request = ++latestNotesRequest
  const category = noteCategory.value
  notesError.value = ''
  try {
    const result = await getNotes(category ?? undefined)
    if (request !== latestNotesRequest) return
    notes.value = result
    if (category === null) noteCategories.value = [...new Set(result.map((note) => note.category))]
  } catch (e) {
    if (request !== latestNotesRequest) return
    notes.value = []
    notesError.value = e instanceof ApiError ? e.message : '공유사항을 불러오지 못했습니다.'
  }
}

watch(noteCategory, loadNotes)

function refresh() {
  load()
  scheduleVersion.value++
  taskVersion.value++
  expenseVersion.value++
  loadNotes()
  if (usersError.value) loadUsers()
}

// 서버는 최신 글을 먼저 주므로 새 글은 맨 위에 둔다. 다른 분류를 보고 있으면 목록에는 넣지 않는다
function addNote(note: SharedNote) {
  if (!noteCategories.value.includes(note.category)) noteCategories.value = [...noteCategories.value, note.category]
  if (noteCategory.value === null || noteCategory.value === note.category) notes.value = [note, ...notes.value]
}

function removeNote(note: SharedNote) {
  notes.value = notes.value.filter((n) => n.id !== note.id)
}

// 등록·수정·완료된 일정을 반영한다. 서버 목록과 같은 순서(시작 시각, id)를 유지한다
function saveSchedule(schedule: Schedule) {
  scheduleVersion.value++
  if (!dashboard.value) return
  dashboard.value.todaySchedules = [
    ...dashboard.value.todaySchedules.filter((s) => s.id !== schedule.id),
    schedule,
  ].sort((a, b) => a.startTime.localeCompare(b.startTime) || a.id - b.id)
}

function removeSchedule(schedule: Schedule) {
  scheduleVersion.value++
  if (!dashboard.value) return
  dashboard.value.todaySchedules = dashboard.value.todaySchedules.filter((s) => s.id !== schedule.id)
}

// 월별 일정에서 수정·완료한 일정. 오늘에 걸치면 오늘 일정에 반영하고, 아니면 오늘 일정에서 뺀다
function syncSchedule(schedule: Schedule) {
  if (!dashboard.value) return
  const today = dashboard.value.date
  if (overlapsDays(schedule.startTime, schedule.endTime, today, addDays(today, 1))) saveSchedule(schedule)
  else removeSchedule(schedule)
}

function addTask(task: Task) {
  taskVersion.value++
  dashboard.value?.incompleteTasks.push(task)
}

// 대시보드는 미완료 할 일만 보여주므로 완료·삭제되면 목록에서 뺀다
function removeTask(task: Task) {
  taskVersion.value++
  if (!dashboard.value) return
  dashboard.value.incompleteTasks = dashboard.value.incompleteTasks.filter((t) => t.id !== task.id)
}

// 서버 목록과 같은 순서(납부 기한, id)로 끼워 넣는다
function addExpense(expense: Expense) {
  expenseVersion.value++
  if (!dashboard.value) return
  dashboard.value.unpaidExpenses = [...dashboard.value.unpaidExpenses, expense].sort(
    (a, b) => a.dueDate.localeCompare(b.dueDate) || a.id - b.id,
  )
}

// 대시보드는 미납 지출만 보여주므로 납부되면 목록에서 뺀다
function removeExpense(expense: Expense) {
  expenseVersion.value++
  if (!dashboard.value) return
  dashboard.value.unpaidExpenses = dashboard.value.unpaidExpenses.filter((e) => e.id !== expense.id)
}

onMounted(() => {
  load()
  loadUsers()
  loadNotes()
})
</script>

<template>
  <main class="dashboard">
    <header>
      <h1>{{ dashboard ? formatDate(dashboard.date) : '대시보드' }}</h1>
      <button v-if="isOwner" type="button" :aria-expanded="inviteOpen" @click="inviteOpen = !inviteOpen">초대코드</button>
      <button type="button" :disabled="loading" @click="refresh">새로고침</button>
      <button type="button" @click="logout">로그아웃</button>
    </header>

    <InviteCodePanel v-if="inviteOpen" @close="inviteOpen = false" />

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

      <ExpenseSection
        :expenses="dashboard.unpaidExpenses"
        :today="dashboard.date"
        @created="addExpense"
        @removed="removeExpense"
      />

      <NoteSection
        :notes="notes"
        :today="dashboard.date"
        :load-error="notesError"
        :categories="noteCategories"
        v-model:category="noteCategory"
        @created="addNote"
        @removed="removeNote"
      />
    </div>

    <MonthlySchedules
      v-if="dashboard"
      :today="dashboard.date"
      :users="users"
      :version="scheduleVersion"
      @saved="syncSchedule"
      @removed="removeSchedule"
    />

    <AllTasks v-if="dashboard" :users="users" :version="taskVersion" />

    <AllExpenses v-if="dashboard" :today="dashboard.date" :version="expenseVersion" />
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

.alert {
  margin-bottom: 16px;
  color: light-dark(#c62828, #ff8a80);
}

@media (max-width: 600px) {
  .dashboard {
    padding: 20px;
  }
}
</style>
