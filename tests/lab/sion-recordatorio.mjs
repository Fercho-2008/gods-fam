// Laboratorio: recordatorios amables de SION (0.6.0) en la app real con datos aparte.
// Pone un culto «hoy, dentro de 30 minutos» y comprueba que SION lo recuerda y que el menú se ve en el panel.
// Uso: node tests/lab/sion-recordatorio.mjs [carpeta capturas]
import { _electron as electron } from 'playwright-core'
import { mkdtempSync, existsSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '../..')
const [shots = tmpdir()] = process.argv.slice(2)
const dataDir = mkdtempSync(join(tmpdir(), 'gf-recordatorio-'))
const silence = join(dataDir, 'silencio.wav')
{
  const pcm = Buffer.alloc(64000), h = Buffer.alloc(44)
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22)
  h.writeUInt32LE(16000, 24); h.writeUInt32LE(32000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40)
  writeFileSync(silence, Buffer.concat([h, pcm]))
}
const exe = [join(root, 'node_modules/electron/dist/electron.exe'), resolve(root, '../gods-fam/node_modules/electron/dist/electron.exe')].find(existsSync)
const args = [join(root, 'out/main/index.js'), '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${silence}`, '--user-data-dir=' + join(dataDir, 'chromium')]
let fails = 0
const check = (ok, what) => { console.log(ok ? '✔' : '✘', what); if (!ok) fails++ }
const app = await electron.launch({ executablePath: exe, args, cwd: root, env: { ...process.env, GODSFAM_DATA_DIR: dataDir, ELECTRON_RENDERER_URL: '', GF_NO_SPLASH: '1' } })
try {
  const page = await app.firstWindow()
  page.on('pageerror', (e) => console.log('[error]', e.message.slice(0, 300)))
  await page.waitForSelector('.app', { timeout: 30000 })
  for (let i = 0; i < 3; i++) await page.keyboard.press('Escape')
  const inv = async (ch, ...a) => { const r = await page.evaluate(([c, x]) => window.gf.invoke(c, ...x), [ch, a]); if (!r.ok) throw new Error(ch + ': ' + JSON.stringify(r.error)); return r.data }
  check((await inv('settings:get')).sion.reminders.on === false, 'Recordatorios apagados por defecto')

  await page.click('.tb-sion-set')
  await page.waitForSelector('.sion-panel')
  await page.waitForFunction(() => document.querySelectorAll('.sion-panel select')[0]?.options.length > 1, null, { timeout: 10000 })
  const sel = await page.$$('.sion-panel select')
  await sel[0].selectOption(await sel[0].evaluate((s) => [...s.options].find((o) => o.value)?.value ?? ''))
  await page.click('.sion-switch input')
  await page.waitForFunction(() => /En espera|Error/.test(document.querySelector('.sion-state')?.textContent ?? ''), null, { timeout: 60000 })
  // activar desde el panel: aparece el menú de cultos
  await page.click('.sion-rem input[type=checkbox]')
  await page.waitForSelector('.sion-rem-box')
  check(await page.locator('.sion-rem-row select').count() >= 2, 'Al activarlos sale el menú: día, hora y antelación')
  await page.locator('.sion-rem-box').scrollIntoViewIfNeeded()
  await page.locator('.sion-rem').screenshot({ path: join(shots, 'sion-recordatorios.png') }).catch(() => {})
  // culto de hoy dentro de 30 minutos (antelación 30) → toca avisar ya
  const d = new Date(Date.now() + 30 * 60000 + 30000)
  const time = `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`
  await page.selectOption('.sion-rem-row select[aria-label="Día"]', String(d.getDay()))
  await page.fill('.sion-rem-row input[type=time]', time)
  await page.waitForFunction((x) => true, null)
  await page.waitForTimeout(600)
  const saved = (await inv('settings:get')).sion.reminders
  check(saved.times[0].time === time && saved.times[0].day === d.getDay() && saved.lead === 30, `Guardado: ${JSON.stringify(saved)}`)
  await page.keyboard.press('Escape')
  await page.evaluate(() => { window.__s = []; setInterval(() => { const x = document.querySelector('.sion-orb-text')?.textContent; if (x && window.__s.at(-1) !== x) window.__s.push(x) }, 100) })
  await page.waitForFunction(() => window.__s.some((x) => /para el culto/.test(x)), null, { timeout: 30000 }).catch(() => {})
  const said = await page.evaluate(() => window.__s)
  check(said.some((x) => /Quedan 30 minutos para el culto de las/.test(x)), `SION recuerda el culto: ${JSON.stringify(said)}`)
  // una sola vez
  await page.waitForTimeout(8000)
  await page.evaluate(() => { window.__speak = 0; const orig = window.gf.invoke; window.gf.invoke = (ch, ...a) => { if (ch === 'sion:speak' && /para el culto/.test(String(a[0]))) window.__speak++; return orig(ch, ...a) } })
  await page.waitForTimeout(45000)
  const again = await page.evaluate(() => window.__speak)
  check(again === 0, `No lo repite (${again} veces más en 45 s)`)
} catch (e) {
  console.log('✘ Error:', e.message)
  fails++
} finally {
  await app.close().catch(() => {})
}
console.log(fails ? `\n${fails} fallo(s)` : '\nTodo correcto')
process.exit(fails ? 1 : 0)
