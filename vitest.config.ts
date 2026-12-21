import { resolve } from 'node:path'
import { defineConfig } from 'vitest/config'

export default defineConfig({
  resolve: {
    alias: {
      '@shared': resolve(__dirname, 'src/shared'),
      '@database': resolve(__dirname, 'src/database')
    }
  },
  test: { include: ['tests/unit/**/*.test.ts'], environment: 'node' }
})
