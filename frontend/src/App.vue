<script setup lang="ts">
import { ref, watch } from 'vue'
import { isLoggedIn } from './auth'
import DashboardView from './components/DashboardView.vue'
import LoginForm from './components/LoginForm.vue'
import SignupForm from './components/SignupForm.vue'

const authView = ref<'login' | 'signup'>('login')

// 가입 후 자동 로그인했다가 로그아웃하면 가입 화면이 아니라 로그인 화면으로 돌아오게 한다
watch(isLoggedIn, (loggedIn) => {
  if (loggedIn) authView.value = 'login'
})
</script>

<template>
  <DashboardView v-if="isLoggedIn" />
  <main v-else id="center">
    <SignupForm v-if="authView === 'signup'" @login="authView = 'login'" />
    <LoginForm v-else @signup="authView = 'signup'" />
  </main>
</template>
