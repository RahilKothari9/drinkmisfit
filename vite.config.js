import { defineConfig } from 'vite';
import { resolve } from 'node:path';

// Relative base so the build works on any GitHub Pages project URL (/<repo>/).
export default defineConfig({
  base: './',
  build: {
    rollupOptions: {
      input: {
        main: resolve(import.meta.dirname, 'index.html'),
        about: resolve(import.meta.dirname, 'about/index.html'),
      },
    },
  },
});
