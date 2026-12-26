import { resolve } from 'node:path'
import { defineConfig } from 'electron-vite'
import react from '@vitejs/plugin-react'
import pkg from './package.json'

/** La versión sale de package.json al compilar: así siempre es la del programa, no la de Electron. */
const define = { __APP_VERSION__: JSON.stringify(pkg.version) }

const alias = {
  '@shared': resolve(__dirname, 'src/shared'),
  '@database': resolve(__dirname, 'src/database'),
  '@renderer': resolve(__dirname, 'src/renderer')
}

export default defineConfig({
  main: {
    resolve: { alias },
    define,
    build: { rollupOptions: { input: { index: resolve(__dirname, 'src/main/index.ts') } } }
  },
  preload: {
    resolve: { alias },
    build: { rollupOptions: { input: { index: resolve(__dirname, 'src/preload/index.ts'), sion: resolve(__dirname, 'src/preload/sion.ts'), shop: resolve(__dirname, 'src/preload/shop.ts') } } }
  },
  renderer: {
    root: resolve(__dirname, 'src/renderer'),
    resolve: { alias },
    plugins: [react()],
    build: {
      rollupOptions: {
        input: {
          index: resolve(__dirname, 'src/renderer/index.html'),
          output: resolve(__dirname, 'src/renderer/output.html'),
          remote: resolve(__dirname, 'src/renderer/remote.html'),
          external: resolve(__dirname, 'src/renderer/external.html'),
          'sion-engine': resolve(__dirname, 'src/renderer/sion-engine.html'),
          'sion-float': resolve(__dirname, 'src/renderer/sion-float.html')
        }
      }
    }
  }
})
