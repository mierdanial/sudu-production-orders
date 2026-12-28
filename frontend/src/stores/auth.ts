import { defineStore } from 'pinia';
import { ref } from 'vue';
import { connectSession, request } from '../api/client.ts';

const STORAGE_KEY = 'session-token';

export const useAuthStore = defineStore('auth', () => {
  // sessionStorage survives a reload but not closing the tab, which suits shared floor terminals.
  const token = ref(sessionStorage.getItem(STORAGE_KEY));
  const expired = ref(false);

  async function signIn(username: string, password: string) {
    const { data } = await request<{ data: { token: string } }>('/auth/login', {
      method: 'POST',
      body: { username, password },
    });
    token.value = data.token;
    expired.value = false;
    sessionStorage.setItem(STORAGE_KEY, data.token);
  }

  function signOut() {
    token.value = null;
    sessionStorage.removeItem(STORAGE_KEY);
  }

  connectSession({
    token: () => token.value,
    onExpired: () => {
      signOut();
      expired.value = true;
    },
  });

  return { token, expired, signIn, signOut };
});
