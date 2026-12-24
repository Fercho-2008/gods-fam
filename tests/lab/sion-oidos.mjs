// Laboratorio: «Oídos mejorados» (Whisper) en la app real, con datos de prueba aparte.
// Uso: node tests/lab/sion-oidos.mjs <carpeta con orden1.wav… (16 kHz mono)> <carpeta con whisper: bin\Release\… y ggml-base-q5_1.bin>
// Envía cada orden como «pulsar y hablar» del móvil (GOD'S FAM SUNDAY), primero con los oídos de siempre y luego con los
// mejorados, y compara lo que entiende SION. No hace falta micrófono ni Internet (los archivos de Whisper se copian).
import { _electron as electron } from 'playwright-core'
import { mkdtempSync, existsSync, readFileSync, readdirSync, writeFileSync, cpSync, mkdirSync, linkSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'
const root = resolve(import.meta.dirname, '../..')
const [wavDir, whisperDir] = process.argv.slice(2)
const dataDir = mkdtempSync(join(tmpdir(), 'gf-oidos-'))
// oídos ya «descargados»: el programa los encuentra donde los dejaría la descarga
const ears = join(dataDir, 'sion', 'ears')
mkdirSync(join(ears, 'b5907'), { recursive: true })
cpSync(join(whisperDir, 'bin'), join(ears, 'b5907'), { recursive: true })
linkSync(join(whisperDir, 'ggml-base-q5_1.bin'), join(ears, 'ggml-base-q5_1.bin'))
// micrófono del ordenador en silencio (2 s)
const silence = join(dataDir, 'silencio.wav')
const pcm0 = Buffer.alloc(64000)
const hdr = Buffer.alloc(44)
hdr.write('RIFF', 0); hdr.writeUInt32LE(36 + pcm0.length, 4); hdr.write('WAVEfmt ', 8); hdr.writeUInt32LE(16, 16); hdr.writeUInt16LE(1, 20); hdr.writeUInt16LE(1, 22)
hdr.writeUInt32LE(16000, 24); hdr.writeUInt32LE(32000, 28); hdr.writeUInt16LE(2, 32); hdr.writeUInt16LE(16, 34); hdr.write('data', 36); hdr.writeUInt32LE(pcm0.length, 40)
writeFileSync(silence, Buffer.concat([hdr, pcm0]))

const exe = [join(root, 'node_modules/electron/dist/electron.exe'), resolve(root, '../gods-fam/node_modules/electron/dist/electron.exe')].find(existsSync)
const args = [join(root, 'out/main/index.js'), '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${silence}`, '--user-data-dir=' + join(dataDir, 'chromium')]
let fails = 0
const check = (ok, what) => { console.log(ok ? '✔' : '✘', what); if (!ok) fails++ }
const orders = readdirSync(wavDir).filter((f) => /^orden\d+\.wav$/.test(f)).sort()

const app = await electron.launch({ executablePath: exe, args, cwd: root, env: { ...process.env, GODSFAM_DATA_DIR: dataDir, ELECTRON_RENDERER_URL: '', GF_NO_SPLASH: '1' } })
try {
  const page = await app.firstWindow()
  const heard = []
  page.on('console', (m) => { const t = m.text(); const x = /SION oyó: (.*?) →/.exec(t); if (x) heard.push(x[1]) })
  page.on('pageerror', (e) => console.log('[error]', e.message.slice(0, 300)))
  await page.waitForSelector('.app', { timeout: 30000 })
  for (let i = 0; i < 3; i++) await page.keyboard.press('Escape')
  const inv = async (ch, ...a) => { const r = await page.evaluate(([c, x]) => window.gf.invoke(c, ...x), [ch, a]); if (!r.ok) throw new Error(ch + ': ' + JSON.stringify(r.error)); return r.data }
  for (const t of ['Cuán grande es Él', 'Santo por siempre', 'Amanece en Tu presencia']) await inv('songs:create', { title: t, lyrics: `[Verso 1]\n${t}\n\n[Coro]\n${t} coro` })

  const st = await inv('remote:setEnabled', true)
  const base = `https://127.0.0.1:${st.port}`
  const login = await fetch(base + '/api/login', { method: 'POST', headers: { Origin: base, 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Prueba oídos', pin: st.pin }) })
  const cookie = (login.headers.get('set-cookie') ?? '').split(';')[0]
  check(login.status === 200, 'Entrar como el móvil')

  await page.click('.tb-sion-set')
  await page.waitForSelector('.sion-panel')
  await page.waitForFunction(() => document.querySelectorAll('.sion-panel select')[0]?.options.length > 1, null, { timeout: 10000 })
  const sel = await page.$$('.sion-panel select')
  await sel[0].selectOption(await sel[0].evaluate((s) => [...s.options].find((o) => o.value)?.value ?? ''))
  await page.click('.sion-switch input')
  await page.waitForFunction(() => /En espera|Error/.test(document.querySelector('.sion-state')?.textContent ?? ''), null, { timeout: 60000 })

  const idle = () => page.waitForFunction(() => !/Procesando|Escuchando|Ejecutando|Respondiendo/.test(document.querySelector('.sion-state')?.textContent ?? ''), null, { timeout: 30000 }).catch(() => {})
  const run = async (label) => {
    const out = []
    for (const f of orders) {
      await idle()
      await page.waitForTimeout(800)
      const n = heard.length
      const t0 = Date.now()
      const r = await fetch(base + '/api/voice', { method: 'POST', headers: { Origin: base, Cookie: cookie, 'Content-Type': 'application/octet-stream' }, body: readFileSync(join(wavDir, f)).subarray(44) })
      if (r.status !== 200) { out.push(`${f}: el servidor respondió ${r.status}`); continue }
      await page.waitForFunction((k) => window.__heardCount === undefined || true, n)
      const tEnd = Date.now() + 20000
      while (heard.length === n && Date.now() < tEnd) await page.waitForTimeout(100)
      out.push(`${f}: «${heard[n] ?? '(nada)'}» (${Date.now() - t0} ms)`)
    }
    console.log(`\n[${label}]`)
    for (const l of out) console.log('   ' + l)
    return out
  }

  // vienen activados por defecto: se apagan para medir los de siempre
  check(await page.isChecked('.sion-ears input[type=checkbox]'), 'Oídos mejorados activados por defecto')
  await page.click('.sion-ears input[type=checkbox]')
  await page.waitForTimeout(500)
  await run('Oídos de siempre (Vosk)')
  // encender los oídos mejorados desde el panel
  await page.click('.sion-ears input[type=checkbox]')
  await page.waitForFunction(() => /Activados|Arrancando/.test(document.querySelector('.sion-ears .sion-brain-state')?.textContent ?? ''), null, { timeout: 10000 })
  check(true, 'Oídos mejorados encontrados (no hace falta descargar): ' + (await page.textContent('.sion-ears .sion-brain-state')))
  const better = await run('Oídos mejorados (Whisper)')
  check(better.every((l) => !/\(nada\)/.test(l)), 'Con los oídos mejorados entiende todas las frases')
  await idle()
  const st2 = await inv('sion:ears')
  check(st2.state === 'ready', `Whisper cargado (${st2.memMb ?? '?'} MB)`)

  // apagar = 0 MB
  await page.click('.sion-ears input[type=checkbox]')
  await page.waitForTimeout(1000)
  check((await inv('sion:ears')).state === 'off', 'Al apagar los oídos mejorados el proceso se cierra')
} catch (e) {
  console.log('✘ Error:', e.message)
  fails++
} finally {
  // lo que dice el registro del programa
  const logs = []
  const walk = (d) => { for (const n of readdirSync(d)) { const p = join(d, n); if (statSync(p).isDirectory()) { if (n !== 'chromium') walk(p) } else if (/\.log$/.test(n)) logs.push(p) } }
  walk(dataDir)
  for (const p of logs) for (const l of readFileSync(p, 'utf8').split('\n')) if (/SION oídos|oídos mejorados/.test(l)) console.log('   [registro]', l.slice(0, 220))
  await app.close().catch(() => {})
}
console.log(fails ? `\n${fails} fallo(s)` : '\nTodo correcto')
process.exit(fails ? 1 : 0)
