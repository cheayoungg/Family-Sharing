<script setup lang="ts">
import { isLoggedIn } from './auth'
import DashboardView from './components/DashboardView.vue'
import LoginForm from './components/LoginForm.vue'
</script>

<template>
  <DashboardView v-if="isLoggedIn" />
  <main v-else id="center">
    <LoginForm />
  </main>
</template>
