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
    rollupOptions: {
      output: {
        // Split heavy vendors so they cache independently and load in parallel.
        manualChunks(id: string) {
          if (!id.includes('node_modules')) return;
          if (id.includes('/three/')) return 'three';
          if (id.includes('@tresjs')) return 'tres';
          if (id.includes('@unovis')) return 'charts';
        },
      },
    },
  },
  test: { environment: 'jsdom', include: ['src/**/*.spec.ts'] },
});
