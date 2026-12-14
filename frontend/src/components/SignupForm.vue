<script setup lang="ts">
import { ref } from 'vue'
import { signup, signupOwner, type InviteCode } from '../api/auth'
import { ApiError } from '../api/client'
import { login } from '../auth'

const emit = defineEmits<{ login: [] }>()

/** member: 초대코드로 가입, owner: 가족장으로 시작 (시스템에 한 번뿐) */
const mode = ref<'member' | 'owner'>('member')
const name = ref('')
const email = ref('')
const password = ref('')
const passwordConfirm = ref('')
const inviteCode = ref('')
const familySize = ref(2)
const submitting = ref(false)
const errorMessage = ref('')
/** 가족장 가입 후 보여줄 초대코드. 다시 조회할 API가 없어 이 화면에서만 볼 수 있다 */
const issuedCode = ref<InviteCode | null>(null)
const copied = ref(false)

function switchMode(next: 'member' | 'owner') {
  mode.value = next
  errorMessage.value = ''
}

async function submit() {
  if (submitting.value) return
  errorMessage.value = ''
  if (password.value !== passwordConfirm.value) {
    errorMessage.value = '비밀번호 확인이 일치하지 않습니다.'
    return
  }
  submitting.value = true
  try {
    const account = { name: name.value.trim(), email: email.value.trim(), password: password.value }
    if (mode.value === 'member') {
      // 코드는 대문자로 발급되므로 소문자로 입력해도 받아준다
      await signup({ ...account, inviteCode: inviteCode.value.trim().toUpperCase() })
      await loginAfterSignup()
      return
    }
    const { inviteCode: code } = await signupOwner({ ...account, familySize: familySize.value })
    // 혼자 쓰는 경우(가족 1명)엔 나눠 줄 코드가 없으니 바로 시작한다
    if (code.maxUses > 0) {
      issuedCode.value = code
    } else {
      await loginAfterSignup()
    }
  } catch (e) {
    errorMessage.value = e instanceof ApiError ? e.message : '회원가입에 실패했습니다.'
  } finally {
    submitting.value = false
  }
}

// 가입은 됐는데 로그인만 실패하면, 다시 가입하지 않도록 로그인 화면으로 보낸다
async function loginAfterSignup() {
  try {
    await login(email.value.trim(), password.value)
  } catch {
    emit('login')
  }
}

async function copyCode() {
  if (!issuedCode.value) return
  try {
    await navigator.clipboard.writeText(issuedCode.value.code)
    copied.value = true
  } catch {
    // 클립보드 권한이 없으면 직접 선택해 복사하도록 코드 글자를 선택해 둔다
    const el = document.querySelector('.code')
    if (el) window.getSelection()?.selectAllChildren(el)
  }
}

async function start() {
  submitting.value = true
  await loginAfterSignup()
  submitting.value = false
}
</script>

<template>
  <div v-if="issuedCode" class="auth">
    <h1>가입 완료</h1>
    <p>가족에게 아래 초대코드를 알려 주세요. 가족 {{ issuedCode.maxUses }}명이 이 코드로 가입할 수 있습니다.</p>
    <p class="code">{{ issuedCode.code }}</p>
    <button type="button" class="secondary" @click="copyCode">{{ copied ? '복사했습니다' : '코드 복사' }}</button>
    <p class="warning">이 코드는 이 화면을 벗어나면 다시 볼 수 없습니다. 꼭 적어 두세요.</p>
    <button type="button" :disabled="submitting" @click="start">시작하기</button>
  </div>

  <form v-else class="auth" @submit.prevent="submit">
    <h1>회원가입</h1>
    <div class="tabs" role="tablist">
      <button
        type="button"
        role="tab"
        :aria-selected="mode === 'member'"
        :class="{ active: mode === 'member' }"
        @click="switchMode('member')"
      >
        초대코드로 가입
      </button>
      <button
        type="button"
        role="tab"
        :aria-selected="mode === 'owner'"
        :class="{ active: mode === 'owner' }"
        @click="switchMode('owner')"
      >
        가족장으로 시작
      </button>
    </div>
    <p v-if="mode === 'owner'" class="hint">처음 시작하는 한 사람만 가족장으로 가입합니다. 가입하면 가족에게 나눠 줄 초대코드가 나옵니다.</p>

    <label v-if="mode === 'member'">
      초대코드
      <input v-model="inviteCode" placeholder="FAMILY-XXXX-XXXX" autocomplete="off" required pattern="\s*\S+\s*" />
    </label>
    <label>
      이름
      <input v-model="name" autocomplete="name" maxlength="50" required pattern=".*\S.*" title="이름을 입력해 주세요." />
    </label>
    <label>
      이메일
      <input v-model="email" type="email" autocomplete="username" required />
    </label>
    <label>
      비밀번호 (8~64자)
      <input v-model="password" type="password" autocomplete="new-password" minlength="8" maxlength="64" required />
    </label>
    <label>
      비밀번호 확인
      <input v-model="passwordConfirm" type="password" autocomplete="new-password" required />
    </label>
    <label v-if="mode === 'owner'">
      가족 인원 (본인 포함)
      <input v-model.number="familySize" type="number" min="1" step="1" required />
    </label>

    <p v-if="errorMessage" class="error" role="alert">{{ errorMessage }}</p>
    <button type="submit" :disabled="submitting">{{ submitting ? '가입 중…' : '가입하기' }}</button>
    <p class="switch">
      이미 계정이 있나요?
      <button type="button" class="link" @click="emit('login')">로그인</button>
    </p>
  </form>
</template>

<style scoped>
.auth {
  display: flex;
  flex-direction: column;
  gap: 16px;
  width: 320px;
  max-width: 100%;
  text-align: left;
}

h1 {
  margin: 0 0 8px;
  font-size: 32px;
  letter-spacing: -0.5px;
  text-align: center;
}

label {
  display: flex;
  flex-direction: column;
  gap: 6px;
  font-size: 15px;
}

input,
button {
  font: inherit;
  padding: 10px 12px;
  border: 1px solid var(--border);
  border-radius: 6px;
}

input {
  color: var(--text-h);
  background: var(--bg);
}

button {
  color: var(--accent);
  background: var(--accent-bg);
  border-color: var(--accent-border);
  cursor: pointer;
}

button:disabled {
  opacity: 0.6;
  cursor: default;
}

.secondary {
  color: var(--text-h);
  background: var(--bg);
  border-color: var(--border);
}

.tabs {
  display: flex;
  border: 1px solid var(--border);
  border-radius: 6px;
  overflow: hidden;
}

.tabs button {
  flex: 1;
  padding: 8px;
  font-size: 15px;
  color: var(--text);
  background: var(--bg);
  border: none;
  border-radius: 0;
}

.tabs button.active {
  color: var(--accent);
  background: var(--accent-bg);
}

.hint,
.switch {
  font-size: 14px;
}

.switch {
  text-align: center;
}

.link {
  padding: 0;
  font-size: 14px;
  border: none;
  background: none;
  text-decoration: underline;
}

.code {
  padding: 16px;
  font-family: var(--mono);
  font-size: 22px;
  text-align: center;
  color: var(--text-h);
  background: var(--code-bg);
  border-radius: 6px;
  user-select: all;
}

.warning,
.error {
  color: light-dark(#c62828, #ff8a80);
  font-size: 15px;
}
</style>
