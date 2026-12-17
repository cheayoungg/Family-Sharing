<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ApiError } from '../api/client'
import { getTasks, type Task } from '../api/tasks'
import type { User } from '../api/users'

const props = defineProps<{
  users: User[]
  /** 남은 할 일에서 등록·완료·삭제가 일어날 때마다 바뀐다. 바뀌면 다시 불러온다 */
  version: number
}>()

/** null이면 전체 */
const assigneeId = ref<number | null>(null)
const tasks = ref<Task[]>([])
const loading = ref(false)
const errorMessage = ref('')
/** 담당자를 빠르게 바꾸면 응답 순서가 뒤바뀔 수 있어, 마지막 요청의 응답만 반영한다 */
let latestRequest = 0

const doneCount = computed(() => tasks.value.filter((t) => t.status === 'DONE').length)

async function load() {
  const request = ++latestRequest
  loading.value = true
  errorMessage.value = ''
  try {
    const result = await getTasks(assigneeId.value ?? undefined)
    if (request === latestRequest) tasks.value = result
  } catch (e) {
    if (request !== latestRequest) return
    tasks.value = []
    errorMessage.value = e instanceof ApiError ? e.message : '할 일을 불러오지 못했습니다.'
  } finally {
    if (request === latestRequest) loading.value = false
  }
}

watch([assigneeId, () => props.version], load, { immediate: true })
</script>

<template>
  <section :aria-busy="loading">
    <div class="heading">
      <h2>할 일 전체 {{ tasks.length }}<small v-if="tasks.length"> · 완료 {{ doneCount }}</small></h2>
      <select v-model="assigneeId" aria-label="담당자 필터">
        <option :value="null">모든 담당자</option>
        <option v-for="user in users" :key="user.id" :value="user.id">{{ user.name }}</option>
      </select>
    </div>

    <p v-if="errorMessage" class="alert" role="alert">
      {{ errorMessage }}
      <button type="button" @click="load">다시 시도</button>
    </p>
    <p v-else-if="loading && !tasks.length">불러오는 중…</p>
    <p v-else-if="!tasks.length">{{ assigneeId === null ? '할 일이 없습니다.' : '이 담당자의 할 일이 없습니다.' }}</p>

    <ul v-else>
      <li v-for="task in tasks" :key="task.id">
        <strong :class="{ done: task.status === 'DONE' }">{{ task.title }}</strong>
        <span>
          {{ task.assignee?.name ?? '담당자 없음' }}{{ task.isRecurring ? ' · 반복' : '' }}
          · {{ task.status === 'DONE' ? '완료' : '남음' }}
        </span>
      </li>
    </ul>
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

small {
  font-size: 15px;
  color: var(--text);
}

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

select {
  min-width: 0;
}

button {
  margin-left: 8px;
  cursor: pointer;
  white-space: nowrap;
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

.done {
  color: var(--text);
  text-decoration: line-through;
}

.alert {
  color: light-dark(#c62828, #ff8a80);
  font-size: 15px;
}
</style>
