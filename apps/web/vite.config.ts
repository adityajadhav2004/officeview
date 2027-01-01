/// <reference types="vitest/config" />
import { fileURLToPath, URL } from 'node:url';
import { defineConfig } from 'vite';
import vue from '@vitejs/plugin-vue';
import tailwindcss from '@tailwindcss/vite';
import { templateCompilerOptions } from '@tresjs/core';

export default defineConfig({
  plugins: [vue({ ...templateCompilerOptions }), tailwindcss()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
      // Use the shared package's TS source directly (no CJS interop in the browser).
      '@officeview/shared': fileURLToPath(
        new URL('../../packages/shared/src/index.ts', import.meta.url),
      ),
    },
  },
  server: { port: 5173 },
  // three.js + charts make the lazily-loaded /office chunk ~950 kB; expected.
  build: {
    chunkSizeWarningLimit: 1200,
    target: 'es2022',
    cssCodeSplit: true,
  },
  test: { environment: 'jsdom', include: ['src/**/*.spec.ts'] },
});
