<script setup lang="ts">
import DashboardView from './components/DashboardView.vue';
import SignInForm from './components/SignInForm.vue';
import { useAuthStore } from './stores/auth.ts';

const auth = useAuthStore();
</script>

<template>
  <DashboardView v-if="auth.token" />
  <SignInForm v-else />
</template>
