<script setup lang="ts">
import { ref } from 'vue'
import { ApiError } from '../api/client'
import {
  completeSchedule,
  createSchedule,
  deleteSchedule,
  updateSchedule,
  type Schedule,
  type ScheduleCreateRequest,
} from '../api/schedules'
import type { User } from '../api/users'
import { currentUserId } from '../auth'
import { addDays, formatDate, formatTime } from '../datetime'
import ScheduleForm from './ScheduleForm.vue'

const props = defineProps<{ schedules: Schedule[]; today: string; users: User[] }>()
// 대시보드는 오늘 일정만 보여주므로, 오늘에 걸친 일정만 saved로 알리고
// 삭제됐거나 다른 날로 옮겨진 일정은 removed로 알린다
const emit = defineEmits<{ saved: [schedule: Schedule]; removed: [schedule: Schedule] }>()

const STATUS_LABEL: Record<Schedule['status'], string> = {
  PLANNED: '예정',
  DONE: '완료',
  CANCELED: '취소',
}

const creating = ref(false)
/** 수정 폼을 열어 둔 일정 id. 한 번에 하나만 연다 */
const editingId = ref<number | null>(null)
/** 완료·삭제 요청을 보내는 중인 일정 id. 중복 클릭을 막는다 */
const pending = ref(new Set<number>())
/** 같은 사람 일정을 연달아 등록하는 경우가 많아 마지막 담당자를 기억한다 */
const lastAssigneeId = ref<number | null>(null)
const errorMessage = ref('')
const notice = ref('')

function clearMessages() {
  errorMessage.value = ''
  notice.value = ''
}

function isMine(schedule: Schedule) {
  return schedule.assignee?.id === currentUserId.value
}

// 서버의 오늘 일정 조건과 같다: 오늘 0시 < 종료 && 시작 < 내일 0시
function overlapsToday(schedule: Schedule) {
  return (
    schedule.endTime > `${props.today}T00:00:00` &&
    schedule.startTime < `${addDays(props.today, 1)}T00:00:00`
  )
}

function report(schedule: Schedule, action: string) {
  if (overlapsToday(schedule)) {
    emit('saved', schedule)
  } else {
    emit('removed', schedule)
    notice.value = `${formatDate(schedule.startTime)} 일정으로 ${action}했습니다.`
  }
}

function openCreate() {
  clearMessages()
  editingId.value = null
  creating.value = true
}

function openEdit(schedule: Schedule) {
  clearMessages()
  creating.value = false
  editingId.value = schedule.id
}

function toRequest(schedule: Schedule): ScheduleCreateRequest {
  return {
    title: schedule.title,
    startTime: schedule.startTime,
    endTime: schedule.endTime,
    assigneeId: schedule.assignee?.id ?? 0,
  }
}

async function create(body: ScheduleCreateRequest) {
  clearMessages()
  const schedule = await createSchedule(body)
  lastAssigneeId.value = body.assigneeId
  creating.value = false
  report(schedule, '등록')
}

async function update(original: Schedule, body: ScheduleCreateRequest) {
  clearMessages()
  try {
    const schedule = await updateSchedule(original.id, body)
    editingId.value = null
    report(schedule, '변경')
  } catch (e) {
    // 그사이 삭제된 일정이면 폼을 닫고 목록에서 뺀다
    if (e instanceof ApiError && e.code === 'SCHEDULE_NOT_FOUND') {
      editingId.value = null
      errorMessage.value = e.message
      emit('removed', original)
      return
    }
    throw e
  }
}

async function run(schedule: Schedule, action: () => Promise<void>, failMessage: string) {
  if (pending.value.has(schedule.id)) return
  clearMessages()
  pending.value.add(schedule.id)
  try {
    await action()
  } catch (e) {
    errorMessage.value = e instanceof ApiError ? e.message : failMessage
    if (e instanceof ApiError && e.code === 'SCHEDULE_NOT_FOUND') emit('removed', schedule)
  } finally {
    pending.value.delete(schedule.id)
  }
}

function complete(schedule: Schedule) {
  return run(schedule, async () => emit('saved', await completeSchedule(schedule.id)), '완료 처리하지 못했습니다.')
}

function remove(schedule: Schedule) {
  if (!confirm(`'${schedule.title}' 일정을 삭제할까요?`)) return
  return run(
    schedule,
    async () => {
      await deleteSchedule(schedule.id)
      emit('removed', schedule)
    },
    '삭제하지 못했습니다.',
  )
}
</script>

<template>
  <section>
    <div class="heading">
      <h2>오늘 일정 {{ schedules.length }}</h2>
      <button v-if="!creating" type="button" @click="openCreate">일정 등록</button>
    </div>

    <ScheduleForm
      v-if="creating"
      :users="users"
      :default-assignee-id="lastAssigneeId"
      submit-label="등록"
      :save="create"
      @cancel="creating = false"
    />

    <p v-if="errorMessage" class="alert" role="alert">{{ errorMessage }}</p>
    <p v-if="notice" class="notice" role="status">{{ notice }}</p>

    <p v-if="!schedules.length">오늘 일정이 없습니다.</p>
    <ul v-else>
      <li v-for="schedule in schedules" :key="schedule.id">
        <ScheduleForm
          v-if="editingId === schedule.id"
          :users="users"
          :initial="toRequest(schedule)"
          submit-label="저장"
          :save="(body) => update(schedule, body)"
          @cancel="editingId = null"
        />
        <template v-else>
          <div class="info">
            <strong :class="{ canceled: schedule.status === 'CANCELED', done: schedule.status === 'DONE' }">
              {{ schedule.title }}
            </strong>
            <span>{{ formatTime(schedule.startTime, today) }} – {{ formatTime(schedule.endTime, today) }}</span>
            <span>{{ schedule.assignee?.name ?? '담당자 없음' }} · {{ STATUS_LABEL[schedule.status] }}</span>
          </div>
          <div class="actions">
            <button
              v-if="schedule.status === 'PLANNED'"
              type="button"
              :disabled="pending.has(schedule.id)"
              @click="complete(schedule)"
            >
              완료
            </button>
            <!-- 수정·삭제는 담당자 본인만 할 수 있다 -->
            <template v-if="isMine(schedule)">
              <button type="button" :disabled="pending.has(schedule.id)" @click="openEdit(schedule)">수정</button>
              <button
                type="button"
                class="danger"
                :disabled="pending.has(schedule.id)"
                @click="remove(schedule)"
              >
                삭제
              </button>
            </template>
          </div>
        </template>
      </li>
    </ul>
  </section>
</template>

<style scoped>
.heading {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

button {
  font: inherit;
  font-size: 15px;
  padding: 6px 10px;
  color: var(--text-h);
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 6px;
  cursor: pointer;
  white-space: nowrap;
}

button:disabled {
  opacity: 0.6;
  cursor: default;
}

.danger {
  color: light-dark(#c62828, #ff8a80);
}

ul {
  list-style: none;
  margin: 0;
  padding: 0;
}

li {
  padding: 12px 0;
  border-top: 1px solid var(--border);
  font-size: 15px;
}

li:not(:has(form)) {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px;
}

.info {
  display: flex;
  flex-direction: column;
  flex: 1 1 140px;
  min-width: 0;
  overflow-wrap: anywhere;
}

.actions {
  display: flex;
  gap: 8px;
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

.alert,
.notice {
  margin-bottom: 12px;
  font-size: 15px;
}

.alert {
  color: light-dark(#c62828, #ff8a80);
}

.notice {
  color: var(--accent);
}
</style>
