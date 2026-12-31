import { defineConfig } from 'vite';

export default defineConfig(({ mode }) => ({
  base: './',
  build: { outDir: mode === 'desktop' ? 'dist/desktop' : 'dist/web', emptyOutDir: true },
}));
