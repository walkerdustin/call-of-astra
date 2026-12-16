import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  build: { target: 'chrome125', chunkSizeWarningLimit: 1100 },
})
