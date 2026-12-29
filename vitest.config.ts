import path from 'path'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: {
      '@/data': path.resolve(import.meta.dirname, './data'),
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  test: {
    // https://vitest.dev/config/globals#globals
    globals: true,
  },
})
