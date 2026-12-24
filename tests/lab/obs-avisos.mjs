// Laboratorio: OBS en la app real contra un OBS falso. Indicador de la barra de estado, apartado de Configuración y avisos
// (escrito y hablado por SION) cuando la emisión se corta. Datos aparte (nunca %APPDATA%).
// Uso: node tests/lab/obs-avisos.mjs [carpeta capturas]
import { _electron as electron } from 'playwright-core'
import { mkdtempSync, existsSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { startFakeObs } from './obs-falso.mjs'

const root = resolve(import.meta.dirname, '../..')
const shots = process.argv[2] ?? tmpdir()
const dataDir = mkdtempSync(join(tmpdir(), 'gf-obs-'))
const silence = join(dataDir, 'silencio.wav')
{
  const pcm = Buffer.alloc(64000), h = Buffer.alloc(44)
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22)
  h.writeUInt32LE(16000, 24); h.writeUInt32LE(32000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40)
  writeFileSync(silence, Buffer.concat([h, pcm]))
}
const exe = [join(root, 'node_modules/electron/dist/electron.exe'), resolve(root, '../gods-fam/node_modules/electron/dist/electron.exe')].find(existsSync)
const args = [join(root, 'out/main/index.js'), '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${silence}`, '--user-data-dir=' + join(dataDir, 'chromium')]
const obs = await startFakeObs()
const app = await electron.launch({ executablePath: exe, args, cwd: root, env: { ...process.env, GODSFAM_DATA_DIR: dataDir, ELECTRON_RENDERER_URL: '', GF_NO_SPLASH: '1' } })
let fails = 0
const check = (ok, what) => { console.log(`${ok ? '✔' : '✘'} ${what}`); if (!ok) fails++ }
try {
  const page = await app.firstWindow()
  page.on('pageerror', (e) => console.log('[error]', e.message.slice(0, 300)))
  await page.waitForSelector('.app', { timeout: 30000 })
  for (let i = 0; i < 3; i++) await page.keyboard.press('Escape')
  const inv = async (ch, ...a) => { const r = await page.evaluate(([c, x]) => window.gf.invoke(c, ...x), [ch, a]); if (!r.ok) throw new Error(ch + ': ' + JSON.stringify(r.error)); return r.data }

  check(!(await page.$('.st-obs')), 'Sin activar, no hay indicador de OBS en la barra de estado')
  await inv('settings:update', { obs: { enabled: true, port: obs.port } })
  await page.reload()
  await page.waitForSelector('.app', { timeout: 30000 })
  for (let i = 0; i < 3; i++) await page.keyboard.press('Escape')
  await page.waitForFunction(() => document.querySelector('.st-obs.on'), null, { timeout: 15000 }).catch(() => {})
  check(!!(await page.$('.st-obs.on.live')), 'Conectado solo: indicador encendido y en rojo (OBS está emitiendo)')
  check(/Emitiendo/.test((await page.textContent('.st-obs').catch(() => '')) ?? ''), 'La barra de estado dice «Emitiendo»')
  await page.screenshot({ path: join(shots, 'obs-barra.png'), clip: { x: 0, y: (page.viewportSize()?.height ?? 800) - 40, width: page.viewportSize()?.width ?? 1280, height: 40 } }).catch(() => {})

  // SION encendido para oír los avisos
  await page.click('.tb-sion-set')
  await page.waitForSelector('.sion-panel')
  await page.waitForFunction(() => document.querySelectorAll('.sion-panel select')[0]?.options.length > 1, null, { timeout: 10000 })
  const sel = await page.$$('.sion-panel select')
  await sel[0].selectOption(await sel[0].evaluate((s) => [...s.options].find((o) => o.value)?.value ?? ''))
  await page.click('.sion-switch input')
  await page.waitForFunction(() => /En espera|Error/.test(document.querySelector('.sion-state')?.textContent ?? ''), null, { timeout: 60000 })
  await page.keyboard.press('Escape')
  // lo que SION dice se ve escrito junto a la esfera mientras habla
  await page.evaluate(() => { window.__spoken = []; setInterval(() => { const x = document.querySelector('.sion-orb-text')?.textContent; if (x && window.__spoken.at(-1) !== x) window.__spoken.push(x) }, 100) })

  obs.event('StreamStateChanged', { outputActive: false, outputState: 'OBS_WEBSOCKET_OUTPUT_STOPPED' })
  await page.waitForFunction(() => /emisión de OBS se ha cortado/.test(document.body.innerText), null, { timeout: 10000 }).catch(() => {})
  check(/emisión de OBS se ha cortado/.test(await page.evaluate(() => document.body.innerText)), 'Emisión cortada: aviso escrito en pantalla')
  await page.waitForFunction(() => window.__spoken.some((x) => /se ha cortado/.test(x)), null, { timeout: 15000 }).catch(() => {})
  check(await page.evaluate(() => window.__spoken.some((x) => /se ha cortado/.test(x))), 'Emisión cortada: SION lo dice en voz alta')
  check(!(await page.$('.st-obs.live')), 'El indicador deja de estar en rojo')
  await page.screenshot({ path: join(shots, 'obs-aviso.png') }).catch(() => {})

  await page.click('.st-obs')
  await page.waitForSelector('#set-obs-state', { timeout: 5000 }).catch(() => {})
  check(/Conectado/.test((await page.textContent('#set-obs-state').catch(() => '')) ?? ''), 'Clic en el indicador: abre Configuración → OBS y dice «Conectado»')
  await page.screenshot({ path: join(shots, 'obs-configuracion.png') }).catch(() => {})

  obs.close()
  await page.waitForFunction(() => /Esperando a OBS/.test(document.querySelector('#set-obs-state')?.textContent ?? ''), null, { timeout: 15000 }).catch(() => {})
  check(/Esperando a OBS/.test((await page.textContent('#set-obs-state').catch(() => '')) ?? ''), 'OBS cerrado: «Esperando a OBS» (sin avisos repetidos)')
} catch (e) {
  console.log('✘ Error:', e.message)
  fails++
} finally {
  await app.close().catch(() => {})
  obs.close()
}
console.log(fails ? `${fails} fallos` : 'Todo correcto')
process.exit(fails ? 1 : 0)
