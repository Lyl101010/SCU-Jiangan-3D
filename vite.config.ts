import { defineConfig } from 'vite'
export default defineConfig({
  base: './',
  build: { target: 'es2020', chunkSizeWarningLimit: 680, assetsInlineLimit: 2048 },
  server: { host: '0.0.0.0' }
})
