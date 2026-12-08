<script setup lang="ts">
import { isLoggedIn, logout } from './auth'
import LoginForm from './components/LoginForm.vue'
</script>

<template>
  <main id="center">
    <template v-if="isLoggedIn">
      <h1>로그인되었습니다</h1>
      <button type="button" class="counter" @click="logout">로그아웃</button>
    </template>
    <LoginForm v-else />
  </main>
</template>
