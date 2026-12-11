import { defineConfig } from 'vitest/config';
import { fileURLToPath, URL } from 'node:url';

export default defineConfig({
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  test: {
    environment: 'jsdom',
    // The routing report prints for a human to read; without this the runner
    // swallows it and `npm run routes` shows nothing.
    disableConsoleIntercept: true,
    include: ['src/**/*.test.ts'],
  },
});
