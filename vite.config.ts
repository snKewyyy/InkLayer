import react from '@vitejs/plugin-react';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  base: './',
  build: { license: { fileName: 'THIRD_PARTY_LICENSES.md' } },
  plugins: [react(), tailwindcss()],
  server: {
    host: '127.0.0.1',
  },
  preview: {
    host: '127.0.0.1',
  },
  test: {
    environment: 'jsdom',
    include: ['src/**/*.{test,spec}.{ts,tsx}'],
  },
});
import tailwindcss from '@tailwindcss/vite';
