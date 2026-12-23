// Laboratorio: cerebro de SION (modo avanzado). Usa el motor y el modelo ya descargados en la carpeta de pruebas
// (enlace duro, sin volver a bajar 1,8 GB), enciende el modo avanzado, pregunta, mide memoria y comprueba que al
// apagarlo el proceso desaparece. Uso: node tests/lab/cerebro.mjs [carpeta de capturas]
import { _electron as electron } from 'playwright-core'
import { mkdtempSync, existsSync, mkdirSync, cpSync, linkSync } from 'node:fs'
import { execFileSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '../..')
const shots = process.argv[2]
const pruebas = 'C:\\Users\\82sev\\Desktop\\APP\\sion-cerebro-prueba'
const dataDir = mkdtempSync(join(tmpdir(), 'gf-brain-'))
const brainDir = join(dataDir, 'sion', 'brain')
mkdirSync(brainDir, { recursive: true })
cpSync(join(pruebas, 'llama'), join(brainDir, 'b13661'), { recursive: true })
linkSync(join(pruebas, 'modelos', 'Qwen3-1.7B-Q8_0.gguf'), join(brainDir, 'Qwen3-1.7B-Q8_0.gguf'))

const exe = [join(root, 'node_modules/electron/dist/electron.exe'), resolve(root, '../gods-fam/node_modules/electron/dist/electron.exe')].find(existsSync)
const launch = () => electron.launch({ executablePath: exe, args: [join(root, 'out/main/index.js'), '--user-data-dir=' + join(dataDir, 'chromium')], cwd: root, env: { ...process.env, GODSFAM_DATA_DIR: dataDir, ELECTRON_RENDERER_URL: '', GF_NO_SPLASH: '1' } })
let fails = 0
const check = (ok, msg) => { console.log((ok ? '✔ ' : '✘ ') + msg); if (!ok) fails++ }
const llamaPids = () => { try { return execFileSync('tasklist', ['/FI', 'IMAGENAME eq llama-server.exe', '/FO', 'CSV', '/NH']).toString().split('\n').filter((l) => l.includes('llama-server')).length } catch { return 0 } }
const inv = async (page, ch, ...a) => { const r = await page.evaluate(([c, args]) => window.gf.invoke(c, ...args), [ch, a]); if (!r?.ok) throw new Error(r?.error ?? 'sin respuesta'); return r.data }

const before = llamaPids()
const app = await launch()
try {
  const page = await app.firstWindow()
  await page.waitForSelector('.app', { timeout: 30000 })
  for (let i = 0; i < 3; i++) await page.keyboard.press('Escape')
  let st = await inv(page, 'sion:brain')
  check(st.state === 'off', `Con los archivos ya presentes, el cerebro está apagado: ${st.state} · ${st.modelLabel} · ${st.why}`)
  check(llamaPids() === before, 'Apagado: no hay ningún proceso del cerebro')

  let err = ''
  try { await inv(page, 'sion:brainChat', [{ role: 'user', content: 'hola' }], []) } catch (e) { err = String(e) }
  check(/apagado/i.test(err), 'Con el modo avanzado apagado, el cerebro no responde (no arranca)')

  await inv(page, 'settings:update', { sion: { enabled: true, advanced: true } })
  const t0 = Date.now()
  const r = await inv(page, 'sion:brainChat', [
    { role: 'system', content: 'Eres SION, asistente de GOD\'S FAM. Español de España, de usted, llamas «señor» al usuario. Una frase.' },
    { role: 'user', content: 'Buenas, ¿me oye?' }
  ], [], 80)
  const t1 = Date.now() - t0
  check(typeof r?.message?.content === 'string' && r.message.content.length > 2, `Responde en ${(t1 / 1000).toFixed(1)} s (con arranque): «${(r?.message?.content ?? '').trim()}»`)
  const t2s = Date.now()
  const r2 = await inv(page, 'sion:brainChat', [{ role: 'user', content: 'Dígame solo «listo».' }], [], 20)
  check(!!r2?.message, `Segunda pregunta (ya cargado) en ${((Date.now() - t2s) / 1000).toFixed(1)} s`)
  st = await inv(page, 'sion:brain')
  check(st.state === 'ready' && llamaPids() === before + 1, `Cargado: un proceso del cerebro, ${st.memMb ?? '?'} MB`)

  // panel de SION
  await page.evaluate(() => document.querySelector('.tb-sion, [title*="asistente" i]')?.click())
  await page.waitForTimeout(800)
  if (shots) await page.screenshot({ path: join(shots, 'cerebro-panel.png') })

  await inv(page, 'settings:update', { sion: { advanced: false } })
  await page.waitForTimeout(1500)
  st = await inv(page, 'sion:brain')
  check(st.state === 'off' && llamaPids() === before, 'Al apagar el modo avanzado, el proceso del cerebro desaparece (0 MB)')

  await inv(page, 'settings:update', { sion: { advanced: true } })
  await inv(page, 'sion:brainChat', [{ role: 'user', content: 'hola' }], [], 16)
  check(llamaPids() === before + 1, 'Al volver a preguntar con el modo encendido, se vuelve a abrir solo')
  await inv(page, 'settings:update', { sion: { enabled: false } })
  await page.waitForTimeout(1500)
  check(llamaPids() === before, 'Al apagar SION entero, el cerebro también se cierra')

  await inv(page, 'settings:update', { sion: { enabled: true, advanced: true } })
  await inv(page, 'sion:brainChat', [{ role: 'user', content: 'hola' }], [], 16)
} finally {
  await app.close()
}
await new Promise((r) => setTimeout(r, 1500))
check(llamaPids() === before, 'Al cerrar GOD\'S FAM con el cerebro cargado, no queda ningún proceso')
console.log(fails ? `\n${fails} fallo(s)` : '\nTodo correcto')
process.exit(fails ? 1 : 0)
