// Abre la versión SION para probarla a mano con la voz real. Datos aparte (no toca %APPDATA%\GodsFam).
// Uso: node tests/lab/sion-probar.mjs <carpeta de datos de prueba> [carpeta con .gfb]
import { _electron as electron } from 'playwright-core'
import { copyFileSync, existsSync, mkdirSync } from 'node:fs'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '../..')
const dataDir = resolve(process.argv[2])
const gfb = process.argv[3]
const fresh = !existsSync(join(dataDir, 'godsfam.db'))
mkdirSync(join(dataDir, 'bibles'), { recursive: true })
if (fresh && gfb) for (const b of ['RVR60.gfb', 'NVI.gfb']) if (existsSync(join(gfb, b))) copyFileSync(join(gfb, b), join(dataDir, 'bibles', b))
const exe = [join(root, 'node_modules/electron/dist/electron.exe'), resolve(root, '../gods-fam/node_modules/electron/dist/electron.exe')].find(existsSync)
const app = await electron.launch({ executablePath: exe, args: [join(root, 'out/main/index.js')], cwd: root, env: { ...process.env, GODSFAM_DATA_DIR: dataDir, ELECTRON_RENDERER_URL: '', GF_NO_SPLASH: '1' } })
const page = await app.firstWindow()
await page.waitForSelector('.app', { timeout: 60000 })
if (fresh) {
  const inv = (ch, ...a) => page.evaluate(([c, x]) => window.gf.invoke(c, ...x), [ch, a])
  await inv('songs:create', { title: 'Santo por siempre', lyrics: '[Verso 1]\nTu nombre es santo\n\n[Coro]\nSanto por siempre' })
  await inv('songs:create', { title: 'Cuán grande es él', lyrics: 'Señor mi Dios, al contemplar los cielos\n\n[Coro]\nCuán grande es él' })
  await page.reload()
}
console.log('Abierto. Ciérralo con la X cuando termines.')
await new Promise((ok) => app.on('close', ok))
