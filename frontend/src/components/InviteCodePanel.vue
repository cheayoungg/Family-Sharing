<script setup lang="ts">
import { onMounted, ref } from 'vue'
import type { InviteCode } from '../api/auth'
import { ApiError } from '../api/client'
import { getMyInviteCode, increaseMaxUses } from '../api/inviteCode'

const emit = defineEmits<{ close: [] }>()

const inviteCode = ref<InviteCode | null>(null)
const errorMessage = ref('')
const copied = ref(false)
const codeEl = ref<HTMLElement | null>(null)

/**
 * 한 번에 늘릴 수 있는 최대 인원. 서버는 상한 없이 받아 int가 넘칠 수 있으므로 화면에서 막는다
 */
const MAX_SLOTS = 10
const slots = ref(1)
const increasing = ref(false)
/** 인원 늘리기 결과. 불러오기 오류와 달리 코드는 계속 보여준다 */
const actionError = ref('')
const notice = ref('')

async function load() {
  try {
    inviteCode.value = await getMyInviteCode()
  } catch (e) {
    errorMessage.value = e instanceof ApiError ? e.message : '초대코드를 불러오지 못했습니다.'
  }
}

async function copy() {
  if (!inviteCode.value) return
  try {
    await navigator.clipboard.writeText(inviteCode.value.code)
    copied.value = true
  } catch {
    // 클립보드 권한이 없으면 직접 복사하도록 코드 글자를 선택해 둔다
    if (codeEl.value) window.getSelection()?.selectAllChildren(codeEl.value)
  }
}

async function increase() {
  if (!inviteCode.value || increasing.value) return
  actionError.value = ''
  notice.value = ''
  const added = slots.value
  increasing.value = true
  try {
    inviteCode.value = await increaseMaxUses(inviteCode.value.id, added)
    notice.value = `${added}명 늘렸습니다.`
    slots.value = 1
  } catch (e) {
    actionError.value = e instanceof ApiError ? e.message : '인원을 늘리지 못했습니다.'
  } finally {
    increasing.value = false
  }
}

onMounted(load)
</script>

<template>
  <div class="panel" role="region" aria-label="초대코드">
    <p v-if="errorMessage" class="alert" role="alert">{{ errorMessage }}</p>
    <p v-else-if="!inviteCode">불러오는 중…</p>
    <template v-else>
      <p ref="codeEl" class="code">{{ inviteCode.code }}</p>
      <p>
        {{ inviteCode.usedCount }} / {{ inviteCode.maxUses }}명 가입
        <template v-if="inviteCode.usedCount >= inviteCode.maxUses"> · 정원이 찼습니다</template>
      </p>
      <form class="increase" @submit.prevent="increase">
        <input
          v-model.number="slots"
          type="number"
          aria-label="늘릴 인원"
          min="1"
          :max="MAX_SLOTS"
          step="1"
          required
        />
        <button type="submit" :disabled="increasing">{{ increasing ? '늘리는 중…' : '인원 늘리기' }}</button>
      </form>
      <p v-if="actionError" class="alert" role="alert">{{ actionError }}</p>
      <p v-else-if="notice" class="notice" role="status">{{ notice }}</p>
    </template>
    <div class="row">
      <button v-if="inviteCode" type="button" @click="copy">{{ copied ? '복사했습니다' : '코드 복사' }}</button>
      <button type="button" @click="emit('close')">닫기</button>
    </div>
  </div>
</template>

<style scoped>
.panel {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 8px 16px;
  margin-bottom: 24px;
  padding: 12px 16px;
  font-size: 15px;
  border: 1px solid var(--border);
  border-radius: 6px;
}

.code {
  padding: 6px 12px;
  font-family: var(--mono);
  font-size: 18px;
  color: var(--text-h);
  background: var(--code-bg);
  border-radius: 6px;
  user-select: all;
}

.increase {
  display: flex;
  align-items: center;
  gap: 8px;
}

.increase input {
  width: 4em;
  font: inherit;
  font-size: 15px;
  padding: 6px 8px;
  color: var(--text-h);
  background: var(--bg);
  border: 1px solid var(--border);
  border-radius: 6px;
}

button:disabled {
  opacity: 0.6;
  cursor: default;
}

.notice {
  color: var(--accent);
}

.row {
  display: flex;
  gap: 8px;
  margin-left: auto;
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

.alert {
  color: light-dark(#c62828, #ff8a80);
}
</style>
