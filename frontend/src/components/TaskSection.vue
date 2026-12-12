<script setup lang="ts">
import { onMounted, ref } from 'vue'
import { ApiError } from '../api/client'
import { completeTask, createTask, deleteTask, type Task } from '../api/tasks'
import { getUsers, type User } from '../api/users'
import { currentUserId } from '../auth'

defineProps<{ tasks: Task[] }>()
// 완료하거나 삭제한 할 일은 미완료 목록에서 빠지므로 둘 다 removed로 알린다
const emit = defineEmits<{ created: [task: Task]; removed: [task: Task] }>()

const users = ref<User[]>([])
const title = ref('')
const assigneeId = ref<number | null>(null)
const isRecurring = ref(false)
const submitting = ref(false)
/** 완료·삭제 요청을 보내는 중인 할 일 id. 중복 클릭을 막는다 */
const pending = ref(new Set<number>())
const errorMessage = ref('')

function toMessage(e: unknown, fallback: string) {
  return e instanceof ApiError ? e.message : fallback
}

async function loadUsers() {
  try {
    users.value = await getUsers()
  } catch (e) {
    errorMessage.value = toMessage(e, '가족 구성원을 불러오지 못했습니다.')
  }
}

async function submit() {
  if (submitting.value || assigneeId.value === null) return
  errorMessage.value = ''
  submitting.value = true
  try {
    const task = await createTask({
      title: title.value.trim(),
      assigneeId: assigneeId.value,
      isRecurring: isRecurring.value,
    })
    emit('created', task)
    // 같은 사람에게 연달아 등록하는 경우가 많아 담당자는 남겨둔다
    title.value = ''
    isRecurring.value = false
  } catch (e) {
    errorMessage.value = toMessage(e, '할 일을 등록하지 못했습니다.')
  } finally {
    submitting.value = false
  }
}

async function removeWith(task: Task, action: (id: number) => Promise<unknown>, failMessage: string) {
  if (pending.value.has(task.id)) return
  errorMessage.value = ''
  pending.value.add(task.id)
  try {
    await action(task.id)
    emit('removed', task)
  } catch (e) {
    errorMessage.value = toMessage(e, failMessage)
    // 그사이 누군가 삭제했다면 목록에 남겨둘 이유가 없다
    if (e instanceof ApiError && e.code === 'TASK_NOT_FOUND') emit('removed', task)
  } finally {
    pending.value.delete(task.id)
  }
}

function complete(task: Task) {
  return removeWith(task, completeTask, '완료 처리하지 못했습니다.')
}

function remove(task: Task) {
  if (!confirm(`'${task.title}'을(를) 삭제할까요?`)) return
  return removeWith(task, deleteTask, '삭제하지 못했습니다.')
}

onMounted(loadUsers)
</script>

<template>
  <section>
    <h2>남은 할 일 {{ tasks.length }}</h2>

    <form @submit.prevent="submit">
      <input
        v-model="title"
        aria-label="할 일"
        placeholder="할 일"
        maxlength="100"
        required
        pattern=".*\S.*"
        title="내용을 입력해 주세요."
      />
      <div class="row">
        <select v-model="assigneeId" aria-label="담당자" required>
          <option :value="null" disabled>담당자</option>
          <option v-for="user in users" :key="user.id" :value="user.id">{{ user.name }}</option>
        </select>
        <label><input v-model="isRecurring" type="checkbox" /> 반복</label>
        <button type="submit" :disabled="submitting">{{ submitting ? '등록 중…' : '등록' }}</button>
      </div>
    </form>

    <p v-if="errorMessage" class="alert" role="alert">{{ errorMessage }}</p>

    <p v-if="!tasks.length">남은 할 일이 없습니다.</p>
    <ul v-else>
      <li v-for="task in tasks" :key="task.id">
        <div>
          <strong>{{ task.title }}</strong>
          <span>{{ task.assignee?.name ?? '담당자 없음' }}{{ task.isRecurring ? ' · 반복' : '' }}</span>
        </div>
        <button type="button" :disabled="pending.has(task.id)" @click="complete(task)">완료</button>
        <!-- 삭제는 담당자 본인만 할 수 있다 -->
        <button
          v-if="task.assignee?.id === currentUserId"
          type="button"
          class="danger"
          :disabled="pending.has(task.id)"
          @click="remove(task)"
        >
          삭제
        </button>
      </li>
    </ul>
  </section>
</template>

<style scoped>
form {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 12px;
}

.row {
  display: flex;
  align-items: center;
  gap: 8px;
}

select {
  flex-grow: 1;
  min-width: 0;
}

label {
  display: flex;
  align-items: center;
  gap: 4px;
  font-size: 15px;
  white-space: nowrap;
}

input:not([type='checkbox']),
select,
button {
  font: inherit;
  font-size: 15px;
  padding: 6px 10px;
  color: var(--text-h);
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 6px;
}

button {
  cursor: pointer;
  white-space: nowrap;
}

.danger {
  color: light-dark(#c62828, #ff8a80);
}

button:disabled {
  opacity: 0.6;
  cursor: default;
}

ul {
  list-style: none;
  margin: 0;
  padding: 0;
}

li {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 12px 0;
  border-top: 1px solid var(--border);
  font-size: 15px;
}

li > div {
  display: flex;
  flex-direction: column;
  flex-grow: 1;
  min-width: 0;
  overflow-wrap: anywhere;
}

strong {
  color: var(--text-h);
  font-weight: 500;
}

.alert {
  margin-bottom: 12px;
  font-size: 15px;
  color: light-dark(#c62828, #ff8a80);
}
</style>
