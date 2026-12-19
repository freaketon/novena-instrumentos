import { defineConfig } from 'vite';

// base relativa: funciona igual en localhost y bajo una subcarpeta de GitHub Pages
export default defineConfig({
  base: './',
  server: { port: 5183, strictPort: true, host: '127.0.0.1' },
  build: { target: 'es2020', chunkSizeWarningLimit: 900 },
  test: { environment: 'node' },
});
