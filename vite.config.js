import { defineConfig } from 'vite';

// base relativa: funciona igual en localhost y bajo una subcarpeta de GitHub Pages
// sello de la versión en la portada: así se sabe cuál está viendo cada celular
const stamp = new Date().toLocaleString('sv-SE', { timeZone: 'America/Bogota' }).slice(5, 16).replace('-', '/');

export default defineConfig({
  base: './',
  define: { __BUILD__: JSON.stringify(stamp) },
  server: { port: 5183, strictPort: true, host: '127.0.0.1' },
  build: { target: 'es2020', chunkSizeWarningLimit: 900 },
  test: { environment: 'node' },
});
