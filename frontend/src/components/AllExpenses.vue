<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ApiError } from '../api/client'
import { getExpenses, type Expense, type ExpenseStatus } from '../api/expenses'
import { formatDate } from '../datetime'

const props = defineProps<{
  today: string
  /** 미납 지출에서 등록·납부·삭제가 일어날 때마다 바뀐다. 바뀌면 다시 불러온다 */
  version: number
}>()

const FILTERS: { value: ExpenseStatus | null; label: string }[] = [
  { value: null, label: '전체' },
  { value: 'UNPAID', label: '미납' },
  { value: 'PAID', label: '납부' },
]

/** null이면 전체 */
const status = ref<ExpenseStatus | null>(null)
const expenses = ref<Expense[]>([])
const loading = ref(false)
const errorMessage = ref('')
/** 필터를 빠르게 바꾸면 응답 순서가 뒤바뀔 수 있어, 마지막 요청의 응답만 반영한다 */
let latestRequest = 0

const EMPTY_MESSAGE: Record<ExpenseStatus, string> = {
  UNPAID: '미납 지출이 없습니다.',
  PAID: '납부한 지출이 없습니다.',
}
const emptyMessage = computed(() => (status.value ? EMPTY_MESSAGE[status.value] : '지출 내역이 없습니다.'))

function formatAmount(value: number) {
  return value.toLocaleString('ko-KR', { maximumFractionDigits: 2 })
}

function isOverdue(expense: Expense) {
  return !expense.paidStatus && expense.dueDate < props.today
}

async function load() {
  const request = ++latestRequest
  loading.value = true
  errorMessage.value = ''
  try {
    const result = await getExpenses(status.value ?? undefined)
    if (request === latestRequest) expenses.value = result
  } catch (e) {
    if (request !== latestRequest) return
    expenses.value = []
    errorMessage.value = e instanceof ApiError ? e.message : '지출 내역을 불러오지 못했습니다.'
  } finally {
    if (request === latestRequest) loading.value = false
  }
}

watch([status, () => props.version], load, { immediate: true })
</script>

<template>
  <section :aria-busy="loading">
    <div class="heading">
      <h2>지출 전체 {{ expenses.length }}</h2>
      <div class="filters" role="group" aria-label="납부 상태">
        <button
          v-for="filter in FILTERS"
          :key="filter.label"
          type="button"
          :aria-pressed="status === filter.value"
          @click="status = filter.value"
        >
          {{ filter.label }}
        </button>
      </div>
    </div>

    <p v-if="errorMessage" class="alert" role="alert">
      {{ errorMessage }}
      <button type="button" class="retry" @click="load">다시 시도</button>
    </p>
    <p v-else-if="loading && !expenses.length">불러오는 중…</p>
    <p v-else-if="!expenses.length">{{ emptyMessage }}</p>

    <ul v-else>
      <li v-for="expense in expenses" :key="expense.id">
        <strong :class="{ paid: expense.paidStatus }">{{ expense.category }} {{ formatAmount(expense.amount) }}원</strong>
        <span :class="{ alert: isOverdue(expense) }">
          {{ formatDate(expense.dueDate) }}까지 · {{ expense.paidStatus ? '납부' : '미납' }}{{
            isOverdue(expense) ? ' · 기한 지남' : ''
          }}
        </span>
        <span v-if="expense.memo">{{ expense.memo }}</span>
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
  flex-wrap: wrap;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.filters {
  display: flex;
  gap: 4px;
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

button[aria-pressed='true'] {
  border-color: var(--accent);
  color: var(--accent);
}

.retry {
  margin-left: 8px;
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

.paid {
  color: var(--text);
}

.alert {
  color: light-dark(#c62828, #ff8a80);
  font-size: 15px;
}
</style>
