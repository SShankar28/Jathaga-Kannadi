// vite.config.ts – build and test configuration for Jathaga Kannadi.
// Vite serves the React app; Vitest (configured in the `test` block) runs unit and golden tests in Node.
import { defineConfig } from 'vitest/config';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Relative base so the static build works on GitHub Pages sub-paths as well as Cloudflare Pages.
  base: './',
  optimizeDeps: {
    // swisseph-wasm loads its .wasm/.data files via `new URL(..., import.meta.url)`; pre-bundling would break those paths.
    exclude: ['swisseph-wasm'],
  },
  test: {
    include: ['tests/**/*.test.ts'],
    environment: 'node',
    testTimeout: 30000,
  },
});
