// Laboratorio: memoria RAM y CPU de GOD'S FAM por proceso (ventana principal, proyección, motor de voz…).
// Uso: node tests/lab/memoria.mjs <wav de silencio>
// Mide: al arrancar, con SION encendido, y tras apagarlo.
import { _electron as electron } from 'playwright-core'
import { mkdtempSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '../..')
const [silence] = process.argv.slice(2)
const dataDir = mkdtempSync(join(tmpdir(), 'gf-mem-'))
const exe = [join(root, 'node_modules/electron/dist/electron.exe'), resolve(root, '../gods-fam/node_modules/electron/dist/electron.exe')].find(existsSync)
const args = [join(root, 'out/main/index.js'), '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${silence}`, '--user-data-dir=' + join(dataDir, 'chromium')]
const app = await electron.launch({ executablePath: exe, args, cwd: root, env: { ...process.env, GODSFAM_DATA_DIR: dataDir, ELECTRON_RENDERER_URL: '', GF_NO_SPLASH: '1' } })

/** Memoria privada (MB) por proceso: más estable que la «de trabajo», que Windows recorta a su gusto. */
const metrics = async (label) => {
  await new Promise((r) => setTimeout(r, 4000))
  const m = await app.evaluate(({ app: a, BrowserWindow }) => {
    const titles = new Map()
    for (const w of BrowserWindow.getAllWindows()) titles.set(w.webContents.getOSProcessId(), w.getTitle() || (w.isVisible() ? 'ventana' : 'oculta'))
    return a.getAppMetrics().map((p) => ({ type: p.type, name: titles.get(p.pid) ?? p.name ?? '', mb: Math.round((p.memory.privateBytes ?? p.memory.workingSetSize) / 1024), cpu: p.cpu.percentCPUUsage }))
  })
  const total = m.reduce((s, p) => s + p.mb, 0)
  console.log(`\n== ${label}: TOTAL ${total} MB`)
  for (const p of m.sort((a, b) => b.mb - a.mb)) console.log(`   ${String(p.mb).padStart(5)} MB  ${p.cpu.toFixed(1).padStart(5)} % CPU  ${p.type}${p.name ? ' · ' + p.name : ''}`)
  return total
}
try {
  const page = await app.firstWindow()
  await page.waitForSelector('.app', { timeout: 30000 })
  for (let i = 0; i < 3; i++) await page.keyboard.press('Escape')
  await metrics('Al arrancar (sin proyección, SION apagado)')
  await page.click('.tb-sion-set')
  await page.waitForFunction(() => document.querySelectorAll('.sion-panel select')[0]?.options.length > 1, null, { timeout: 10000 })
  const sel = await page.$$('.sion-panel select')
  await sel[0].selectOption(await sel[0].evaluate((s) => [...s.options].find((o) => o.value)?.value ?? ''))
  await page.click('.sion-switch input')
  await page.waitForFunction(() => /En espera|Error/.test(document.querySelector('.sion-state')?.textContent ?? ''), null, { timeout: 60000 })
  await page.keyboard.press('Escape')
  await metrics('SION encendido (en espera)')
  await page.click('.tb-sion-set')
  await page.click('.sion-switch input')
  await page.keyboard.press('Escape')
  await metrics('SION apagado otra vez')
} finally {
  await app.close().catch(() => {})
}
