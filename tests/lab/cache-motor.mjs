// Laboratorio: la caché del motor de voz no crece con cada arranque (antes: una copia de 17 MB más cada vez).
// Abre la app 3 veces con el asistente encendido (datos aparte, nunca %APPDATA%) y cuenta las copias guardadas.
import { _electron as electron } from 'playwright-core'
import { existsSync, mkdtempSync, readdirSync, statSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '../..')
const dataDir = mkdtempSync(join(tmpdir(), 'gf-cache-'))
const silence = join(dataDir, 'silencio.wav')
{
  const pcm = Buffer.alloc(64000), h = Buffer.alloc(44)
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22)
  h.writeUInt32LE(16000, 24); h.writeUInt32LE(32000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40)
  writeFileSync(silence, Buffer.concat([h, pcm]))
}
const exe = join(root, 'node_modules/electron/dist/electron.exe')
const blobs = () => {
  const out = []
  const walk = (d) => { if (!existsSync(d)) return; for (const f of readdirSync(d)) { const p = join(d, f); statSync(p).isDirectory() ? walk(p) : out.push(statSync(p).size) } }
  walk(join(dataDir, 'chromium', 'IndexedDB'))
  return out.filter((s) => s > 1e6)
}
let fails = 0
for (let run = 1; run <= 3; run++) {
  const app = await electron.launch({ executablePath: exe, args: [join(root, 'out/main/index.js'), '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${silence}`], cwd: root, env: { ...process.env, GODSFAM_DATA_DIR: dataDir, ELECTRON_RENDERER_URL: '', GF_NO_SPLASH: '1' } })
  const page = await app.firstWindow()
  await page.waitForSelector('.app', { timeout: 30000 })
  for (let i = 0; i < 3; i++) await page.keyboard.press('Escape')
  if (run === 1) {
    await page.click('.tb-sion-set')
    await page.waitForSelector('.sion-panel')
    await page.waitForFunction(() => document.querySelectorAll('.sion-panel select')[0]?.options.length > 1, null, { timeout: 10000 })
    const sel = await page.$$('.sion-panel select')
    await sel[0].selectOption(await sel[0].evaluate((s) => [...s.options].find((o) => o.value)?.value ?? ''))
    await page.click('.sion-switch input')
    await page.keyboard.press('Escape')
  }
  // el motor arranca solo con el asistente encendido: se espera a que esté «En espera»
  await page.waitForFunction(() => /idle/.test(document.querySelector('[data-sion-status]')?.getAttribute('data-sion-status') ?? ''), null, { timeout: 60000 }).catch(() => console.log('  (el asistente no llegó a «En espera»)'))
  await page.waitForTimeout(3000)
  await app.close()
  const b = blobs()
  const ok = b.length <= 1
  console.log(`${ok ? '✔' : '✘'} Arranque ${run}: ${b.length} copia(s) del modelo guardada(s) (${Math.round(b.reduce((a, x) => a + x, 0) / 1048576)} MB)`)
  if (!ok) fails++
}
console.log(fails ? `${fails} fallos` : 'Todo correcto: la caché no crece')
process.exit(fails ? 1 : 0)
