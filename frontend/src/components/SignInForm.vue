<script setup lang="ts">
import { ref } from 'vue';
import { messageFrom } from '../api/client.ts';
import { useAuthStore } from '../stores/auth.ts';

const auth = useAuthStore();
const username = ref('');
const password = ref('');
const submitting = ref(false);
const error = ref(auth.expired ? 'Your session has expired. Sign in again.' : '');
const showDemoHint = import.meta.env.DEV;

async function submit() {
  submitting.value = true;
  error.value = '';
  try {
    await auth.signIn(username.value, password.value);
  } catch (cause) {
    error.value = messageFrom(cause);
  } finally {
    submitting.value = false;
  }
}
</script>

<template>
  <main class="sign-in">
    <form class="sign-in__form" @submit.prevent="submit">
      <h1>Production orders</h1>
      <p class="sign-in__intro">Sign in to see what the floor is building and what is due next.</p>

      <p v-if="error" class="notice notice--error" role="alert">{{ error }}</p>

      <label class="field">
        <span class="field__label">Username</span>
        <input v-model="username" name="username" autocomplete="username" required />
      </label>
      <label class="field">
        <span class="field__label">Password</span>
        <input v-model="password" name="password" type="password" autocomplete="current-password" required />
      </label>

      <button class="button button--primary" :disabled="submitting">
        {{ submitting ? 'Signing in…' : 'Sign in' }}
      </button>
      <p v-if="showDemoHint" class="sign-in__hint">
        Demo account: <strong>manager</strong> with password <strong>demo-password</strong>
      </p>
    </form>
  </main>
</template>

<style scoped>
.sign-in {
  min-height: 100dvh;
  display: grid;
  place-items: center;
  padding: 1.5rem;
  background: var(--enamel);
}
.sign-in__form {
  width: min(100%, 25rem);
  display: grid;
  gap: 1.125rem;
  padding: 2rem;
  background: var(--sheet);
  border-radius: 4px;
  border-top: 8px solid var(--amber);
}
.sign-in__intro {
  margin-top: -0.75rem;
  color: var(--muted);
}
.sign-in__hint {
  font-size: 0.875rem;
  color: var(--muted);
}
</style>
