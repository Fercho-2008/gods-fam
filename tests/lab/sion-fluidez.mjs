// Laboratorio de fluidez del asistente: mide fotogramas por segundo y tirones mientras se ven el aura y la esfera.
// Uso: node tests/lab/sion-fluidez.mjs <wav de silencio> [carpeta capturas]
import { _electron as electron } from 'playwright-core'
import { mkdtempSync, existsSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '../..')
const [silence, shotsArg] = process.argv.slice(2)
const shots = shotsArg ? resolve(shotsArg) : null
if (shots) mkdirSync(shots, { recursive: true })
const dataDir = mkdtempSync(join(tmpdir(), 'gf-fluidez-'))
const exe = [join(root, 'node_modules/electron/dist/electron.exe'), resolve(root, '../gods-fam/node_modules/electron/dist/electron.exe')].find(existsSync)
const args = [join(root, 'out/main/index.js'), '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${silence}`, '--user-data-dir=' + join(dataDir, 'chromium')]
const app = await electron.launch({ executablePath: exe, args, cwd: root, env: { ...process.env, GODSFAM_DATA_DIR: dataDir, ELECTRON_RENDERER_URL: '', GF_NO_SPLASH: '1' } })
try {
  const page = await app.firstWindow()
  await page.setViewportSize({ width: 1500, height: 860 }).catch(() => {})
  await page.waitForSelector('.app', { timeout: 30000 })
  for (let i = 0; i < 3; i++) await page.keyboard.press('Escape')
  await page.click('.tb-sion-set')
  await page.waitForFunction(() => document.querySelectorAll('.sion-panel select')[0]?.options.length > 1, null, { timeout: 10000 })
  const sel = await page.$$('.sion-panel select')
  await sel[0].selectOption(await sel[0].evaluate((s) => [...s.options].find((o) => o.value)?.value ?? ''))
  await page.click('.sion-switch input')
  await page.waitForFunction(() => /En espera|Error/.test(document.querySelector('.sion-state')?.textContent ?? ''), null, { timeout: 60000 })
  await page.keyboard.press('Escape')
  // para buscar qué pieza da tirones: CSS de prueba (p. ej. quitar el aura)
  if (process.env.GF_CSS) await page.addStyleTag({ content: process.env.GF_CSS })
  await page.waitForTimeout(800)

  const measure = (ms) =>
    page.evaluate(
      (dur) =>
        new Promise((done) => {
          const gaps = []
          let last = performance.now()
          let long = 0
          const po = new PerformanceObserver((l) => (long += l.getEntries().length))
          try { po.observe({ type: 'longtask', buffered: false }) } catch { /* sin soporte */ }
          const end = last + dur
          const f = (t) => {
            gaps.push(t - last)
            last = t
            if (t < end) requestAnimationFrame(f)
            else {
              po.disconnect()
              gaps.sort((a, b) => a - b)
              const avg = gaps.reduce((s, g) => s + g, 0) / gaps.length
              done({ fps: Math.round(1000 / avg), p95: Math.round(gaps[Math.floor(gaps.length * 0.95)]), tirones: gaps.filter((g) => g > 50).length, tareasLargas: long, n: gaps.length })
            }
          }
          requestAnimationFrame(f)
        }),
      ms
    )

  console.log('En reposo (sin asistente a la vista):', JSON.stringify(await measure(2000)))
  // despertar con el botón «Hablar»: aura + esfera
  const pAura = measure(1800)
  await page.click('.tb-sion-talk')
  if (shots) {
    await page.waitForTimeout(350)
    await page.screenshot({ path: join(shots, 'aura.png') })
  }
  console.log('Aura + aparición de la esfera:', JSON.stringify(await pAura))
  console.log('Esfera escuchando:', JSON.stringify(await measure(3000)))
  // segunda y tercera activación (ya «en caliente»)
  for (const n of [2, 3]) {
    await page.keyboard.press('Escape')
    await page.waitForTimeout(1500)
    const p = measure(1800)
    await page.click('.tb-sion-talk')
    console.log(`Aura + aparición (vez ${n}):`, JSON.stringify(await p))
  }
  if (shots) await page.screenshot({ path: join(shots, 'esfera.png') })
} finally {
  await app.close().catch(() => {})
}
