<script setup lang="ts">
import { ref } from 'vue'
import { ApiError } from '../api/client'
import { login, sessionExpired } from '../auth'

const emit = defineEmits<{ signup: [] }>()

const email = ref('')
const password = ref('')
const errorMessage = ref('')
const submitting = ref(false)

async function submit() {
  if (submitting.value) return
  errorMessage.value = ''
  submitting.value = true
  try {
    await login(email.value, password.value)
  } catch (e) {
    errorMessage.value = e instanceof ApiError ? e.message : '로그인에 실패했습니다.'
  } finally {
    submitting.value = false
  }
}
</script>

<template>
  <form class="login" @submit.prevent="submit">
    <h1>로그인</h1>
    <label>
      이메일
      <input v-model="email" type="email" autocomplete="username" required />
    </label>
    <label>
      비밀번호
      <input v-model="password" type="password" autocomplete="current-password" required />
    </label>
    <p v-if="errorMessage" class="error" role="alert">{{ errorMessage }}</p>
    <p v-else-if="sessionExpired" class="error" role="alert">
      로그인이 만료되었습니다. 다시 로그인해 주세요.
    </p>
    <button type="submit" :disabled="submitting">
      {{ submitting ? '로그인 중…' : '로그인' }}
    </button>
    <p class="switch">
      계정이 없나요?
      <button type="button" class="link" @click="emit('signup')">회원가입</button>
    </p>
  </form>
</template>

<style scoped>
.login {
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

.switch {
  font-size: 14px;
  text-align: center;
}

.link {
  padding: 0;
  font-size: 14px;
  border: none;
  background: none;
  text-decoration: underline;
}

.error {
  color: light-dark(#c62828, #ff8a80);
  font-size: 15px;
}
</style>
