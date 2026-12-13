<script setup lang="ts">
import { ref } from 'vue'
import { ApiError } from '../api/client'
import type { ScheduleCreateRequest } from '../api/schedules'
import type { User } from '../api/users'
import { addMinutes, nextHourInSeoul } from '../datetime'

const props = defineProps<{
  users: User[]
  /** 수정할 때 채워 둘 값. 없으면 새 일정으로 보고 다음 정각부터 1시간을 채운다 */
  initial?: ScheduleCreateRequest
  submitLabel: string
  /** 저장 요청. 실패하면 던진 오류 메시지를 폼에 보여준다 */
  save: (body: ScheduleCreateRequest) => Promise<void>
  /** 새 일정이면 이전에 고른 담당자를 기본값으로 쓴다 */
  defaultAssigneeId?: number | null
}>()
const emit = defineEmits<{ cancel: [] }>()

const defaultStart = nextHourInSeoul()
const title = ref(props.initial?.title ?? '')
/** datetime-local 값 (yyyy-MM-ddTHH:mm) */
const startTime = ref(props.initial?.startTime.slice(0, 16) ?? defaultStart)
const endTime = ref(props.initial?.endTime.slice(0, 16) ?? addMinutes(defaultStart, 60))
const assigneeId = ref<number | null>(props.initial?.assigneeId ?? props.defaultAssigneeId ?? null)
const submitting = ref(false)
const errorMessage = ref('')

// 시작을 종료와 같거나 늦게 옮기면 종료를 1시간 뒤로 따라 옮긴다
function onStartChange() {
  if (startTime.value && endTime.value <= startTime.value) {
    endTime.value = addMinutes(startTime.value, 60)
  }
}

async function submit() {
  if (submitting.value || assigneeId.value === null) return
  errorMessage.value = ''
  if (endTime.value <= startTime.value) {
    errorMessage.value = '종료 시간은 시작 시간보다 늦어야 합니다.'
    return
  }
  submitting.value = true
  try {
    await props.save({
      title: title.value.trim(),
      startTime: `${startTime.value}:00`,
      endTime: `${endTime.value}:00`,
      assigneeId: assigneeId.value,
    })
  } catch (e) {
    errorMessage.value = e instanceof ApiError ? e.message : '저장하지 못했습니다.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <form @submit.prevent="submit">
    <input
      v-model="title"
      aria-label="일정 제목"
      placeholder="일정 제목"
      maxlength="100"
      required
      pattern=".*\S.*"
      title="내용을 입력해 주세요."
    />
    <label>
      시작
      <input v-model="startTime" type="datetime-local" required @change="onStartChange" />
    </label>
    <label>
      종료
      <input v-model="endTime" type="datetime-local" :min="startTime" required />
    </label>
    <select v-model="assigneeId" aria-label="담당자" required>
      <option :value="null" disabled>담당자</option>
      <option v-for="user in users" :key="user.id" :value="user.id">{{ user.name }}</option>
    </select>
    <p v-if="errorMessage" class="alert" role="alert">{{ errorMessage }}</p>
    <div class="row">
      <button type="button" @click="emit('cancel')">취소</button>
      <button type="submit" :disabled="submitting">{{ submitting ? '저장 중…' : submitLabel }}</button>
    </div>
  </form>
</template>

<style scoped>
form {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 12px;
}

label {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 15px;
  white-space: nowrap;
}

label input {
  flex-grow: 1;
  min-width: 0;
}

.row {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

input,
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

button:disabled {
  opacity: 0.6;
  cursor: default;
}

.alert {
  font-size: 15px;
  color: light-dark(#c62828, #ff8a80);
}
</style>
