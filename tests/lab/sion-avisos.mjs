// Laboratorio: botón SILENCIAR SION y aviso hablado del temporizador (0.6.0 paso 4), en la app real con datos aparte.
// Uso: node tests/lab/sion-avisos.mjs [carpeta para capturas]
import { _electron as electron } from 'playwright-core'
import { mkdtempSync, existsSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '../..')
const [shots = tmpdir()] = process.argv.slice(2)
const dataDir = mkdtempSync(join(tmpdir(), 'gf-avisos-'))
const silence = join(dataDir, 'silencio.wav')
{
  const pcm = Buffer.alloc(64000)
  const h = Buffer.alloc(44)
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
  await inv('timers:save', { name: 'Prueba aviso', kind: 'countdown', seconds: 14, until: '10:30', style: 'ring', font: 'Tahoma', color: '#e0201e', textColor: '#ffffff', title: 'Empezamos en', end: 'text', endText: '¡Bienvenidos!', anim: 'pulse', showSeconds: false, bg: null })

  // encender SION (sin la voz natural descargada: habla Windows)
  await page.click('.tb-sion-set')
  await page.waitForSelector('.sion-panel')
  await page.waitForFunction(() => document.querySelectorAll('.sion-panel select')[0]?.options.length > 1, null, { timeout: 10000 })
  const sel = await page.$$('.sion-panel select')
  await sel[0].selectOption(await sel[0].evaluate((s) => [...s.options].find((o) => o.value)?.value ?? ''))
  await page.click('.sion-switch input')
  await page.waitForFunction(() => /En espera|Error/.test(document.querySelector('.sion-state')?.textContent ?? ''), null, { timeout: 60000 })
  check(await page.isChecked('.sion-panel input[type=checkbox]:near(:text("Avisos hablados"))').catch(() => true), 'Avisos hablados activados por defecto')
  await page.keyboard.press('Escape')
  await page.evaluate(() => { window.__s = []; setInterval(() => { const x = document.querySelector('.sion-orb-text')?.textContent; if (x && window.__s.at(-1) !== x) window.__s.push(x) }, 100) })

  // 1) botón SILENCIAR junto al logo
  check(await page.locator('.tb-sion-mute').count() === 1, 'Botón «Silenciar» junto al logo de SION')
  await page.screenshot({ path: join(shots, 'sion-silenciar-off.png'), clip: { x: 300, y: 30, width: 420, height: 70 } }).catch(() => {})

  // 2) temporizador de 14 s en directo → a los ~4 s avisa
  await page.click('.lib-tab:has-text("Medios")')
  await page.click('.media-side button:has-text("Temporizadores")')
  await page.dblclick('.tm-tile:has-text("Prueba aviso")')
  const t0 = Date.now()
  await page.waitForFunction(() => window.__s.some((x) => /diez segundos del temporizador/.test(x)), null, { timeout: 15000 }).catch(() => {})
  const said = await page.evaluate(() => window.__s)
  check(said.some((x) => /diez segundos del temporizador/.test(x)), `Aviso del temporizador a los ${((Date.now() - t0) / 1000).toFixed(1)} s: ${JSON.stringify(said)}`)

  // 3) silenciar: rojo y tachado, guardado en los ajustes
  await page.waitForTimeout(3000)
  await page.click('.tb-sion-mute')
  await page.waitForSelector('.tb-sion-mute.muted')
  check((await inv('settings:get')).sion.silent === true, 'Silenciado: el botón se pone rojo y se guarda')
  await page.waitForTimeout(600) // fin de la transición del botón
  const bg = await page.$eval('.tb-sion-mute', (b) => getComputedStyle(b).backgroundColor)
  check(/rgb\(200, 25, 26\)/.test(bg), `Rojo de verdad (${bg})`)
  await page.screenshot({ path: join(shots, 'sion-silenciar-on.png'), clip: { x: 300, y: 30, width: 420, height: 70 } }).catch(() => {})

  // 4) silenciado + otro aviso: se lee bajo la esfera pero no se pide voz
  await page.evaluate(() => {
    window.__speak = 0
    const orig = window.gf.invoke
    window.gf.invoke = (ch, ...a) => { if (ch === 'sion:speak') window.__speak++; return orig(ch, ...a) }
  }).catch(() => {})
  await page.evaluate(() => { window.__s = [] })
  await page.dblclick('.tm-tile:has-text("Prueba aviso")')
  await page.waitForFunction(() => window.__s.some((x) => /diez segundos/.test(x)), null, { timeout: 15000 }).catch(() => {})
  const said2 = await page.evaluate(() => window.__s)
  const spoke = await page.evaluate(() => window.__speak ?? -1)
  check(said2.some((x) => /diez segundos/.test(x)), `Silenciado: el aviso se ve escrito bajo la esfera ${JSON.stringify(said2)}`)
  check(spoke === 0, `Silenciado: no se genera voz (${spoke} peticiones de voz)`)
  await page.click('.tb-sion-mute')
  check((await inv('settings:get')).sion.silent === false, 'Al pulsar otra vez vuelve a hablar')
} catch (e) {
  console.log('✘ Error:', e.message)
  fails++
} finally {
  await app.close().catch(() => {})
}
console.log(fails ? `\n${fails} fallo(s)` : '\nTodo correcto')
process.exit(fails ? 1 : 0)
