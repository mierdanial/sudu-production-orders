import vue from '@vitejs/plugin-vue';
import { loadEnv } from 'vite';
import { defineConfig } from 'vitest/config';

export default defineConfig(({ mode }) => {
  // Read the API's own port setting, so changing it in backend/.env needs no second edit here.
  const { PORT = '4000' } = loadEnv(mode, '../backend', 'PORT');

  return {
    plugins: [vue()],
    server: {
      // Same origin in development and production, so the API needs no CORS rules.
      proxy: { '/api': `http://localhost:${PORT}` },
    },
    test: { environment: 'happy-dom' },
  };
});
