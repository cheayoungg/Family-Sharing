<script setup lang="ts">
import { ref } from 'vue'
import { ApiError } from '../api/client'
import { createExpense, deleteExpense, payExpense, type Expense } from '../api/expenses'
import { formatDate } from '../datetime'

const props = defineProps<{ expenses: Expense[]; today: string }>()
// 납부하거나 삭제한 지출은 미납 목록에서 빠지므로 둘 다 removed로 알린다
const emit = defineEmits<{ created: [expense: Expense]; removed: [expense: Expense] }>()

/** 서버 제약과 같다: 정수부 15자리, 소수점 아래 2자리 이하 */
const AMOUNT_PATTERN = '\\d{1,15}(\\.\\d{1,2})?'

const formOpen = ref(false)
const category = ref('')
const amount = ref('')
const dueDate = ref('')
const memo = ref('')
const submitting = ref(false)
/** 납부·삭제 요청을 보내는 중인 지출 id. 중복 클릭을 막는다 */
const pending = ref(new Set<number>())
const errorMessage = ref('')

function toMessage(e: unknown, fallback: string) {
  return e instanceof ApiError ? e.message : fallback
}

function formatAmount(value: number) {
  return value.toLocaleString('ko-KR', { maximumFractionDigits: 2 })
}

function openForm() {
  errorMessage.value = ''
  if (!dueDate.value) dueDate.value = props.today
  formOpen.value = true
}

async function submit() {
  if (submitting.value) return
  errorMessage.value = ''
  // 패턴은 0도 통과시키므로 0보다 큰지 따로 본다
  if (!(Number(amount.value) > 0)) {
    errorMessage.value = '금액은 0보다 커야 합니다.'
    return
  }
  submitting.value = true
  try {
    const expense = await createExpense({
      category: category.value.trim(),
      amount: amount.value,
      dueDate: dueDate.value,
      memo: memo.value.trim() || null,
    })
    emit('created', expense)
    category.value = ''
    amount.value = ''
    dueDate.value = ''
    memo.value = ''
    formOpen.value = false
  } catch (e) {
    errorMessage.value = toMessage(e, '지출을 등록하지 못했습니다.')
  } finally {
    submitting.value = false
  }
}

async function removeWith(expense: Expense, action: (id: number) => Promise<unknown>, failMessage: string) {
  if (pending.value.has(expense.id)) return
  errorMessage.value = ''
  pending.value.add(expense.id)
  try {
    await action(expense.id)
    emit('removed', expense)
  } catch (e) {
    errorMessage.value = toMessage(e, failMessage)
    // 그사이 누군가 삭제했다면 목록에 남겨둘 이유가 없다
    if (e instanceof ApiError && e.code === 'EXPENSE_NOT_FOUND') emit('removed', expense)
  } finally {
    pending.value.delete(expense.id)
  }
}

function pay(expense: Expense) {
  return removeWith(expense, payExpense, '납부 처리하지 못했습니다.')
}

function remove(expense: Expense) {
  if (!confirm(`'${expense.category} ${formatAmount(expense.amount)}원'을(를) 삭제할까요?`)) return
  return removeWith(expense, deleteExpense, '삭제하지 못했습니다.')
}
</script>

<template>
  <section>
    <div class="heading">
      <h2>미납 지출 {{ expenses.length }}</h2>
      <button v-if="!formOpen" type="button" @click="openForm">지출 등록</button>
    </div>

    <form v-if="formOpen" @submit.prevent="submit">
      <input
        v-model="category"
        aria-label="분류"
        placeholder="분류 (예: 관리비)"
        maxlength="50"
        required
        pattern=".*\S.*"
        title="내용을 입력해 주세요."
      />
      <label>
        금액
        <input
          v-model.trim="amount"
          inputmode="decimal"
          placeholder="0"
          required
          :pattern="AMOUNT_PATTERN"
          title="숫자만 입력해 주세요. 소수점 아래는 둘째 자리까지 됩니다."
        />
        원
      </label>
      <label>
        납부 기한
        <input v-model="dueDate" type="date" required />
      </label>
      <input v-model="memo" aria-label="메모" placeholder="메모 (선택)" maxlength="255" />
      <div class="row">
        <button type="button" @click="formOpen = false">취소</button>
        <button type="submit" :disabled="submitting">{{ submitting ? '등록 중…' : '등록' }}</button>
      </div>
    </form>

    <p v-if="errorMessage" class="alert" role="alert">{{ errorMessage }}</p>

    <p v-if="!expenses.length">미납 지출이 없습니다.</p>
    <ul v-else>
      <li v-for="expense in expenses" :key="expense.id">
        <div class="info">
          <strong>{{ expense.category }} {{ formatAmount(expense.amount) }}원</strong>
          <span :class="{ alert: expense.dueDate < today }">
            {{ formatDate(expense.dueDate) }}까지{{ expense.dueDate < today ? ' · 기한 지남' : '' }}
          </span>
          <span v-if="expense.memo">{{ expense.memo }}</span>
        </div>
        <button type="button" :disabled="pending.has(expense.id)" @click="pay(expense)">납부</button>
        <button type="button" class="danger" :disabled="pending.has(expense.id)" @click="remove(expense)">삭제</button>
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

.info {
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
  color: light-dark(#c62828, #ff8a80);
}

p.alert {
  margin-bottom: 12px;
  font-size: 15px;
}
</style>
