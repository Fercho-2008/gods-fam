// Laboratorio: órdenes de voz de punta a punta en la app real, sin micrófono ni Internet. Datos aparte (nunca %APPDATA%).
// Cada frase se genera con la voz de Windows (16 kHz mono), se envía como «pulsar y hablar» del móvil (GOD'S FAM SUNDAY)
// y se apunta lo que SION entendió y lo que respondió.
// Uso: node tests/lab/sion-ordenes.mjs [carpeta capturas] -- "frase 1" "frase 2" …
//   GF_LAB_SETUP=archivo.mjs  módulo opcional con export default async ({ page, inv }) => {} para preparar datos.
import { _electron as electron } from 'playwright-core'
import { mkdtempSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { pathToFileURL } from 'node:url'

process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'
const root = resolve(import.meta.dirname, '../..')
const argv = process.argv.slice(2)
const sep = argv.indexOf('--')
const shots = sep > 0 ? argv[0] : tmpdir()
const phrases = sep >= 0 ? argv.slice(sep + 1) : argv
const dataDir = mkdtempSync(join(tmpdir(), 'gf-ordenes-'))

/** WAV de 16 kHz mono con la voz española de Windows (System.Speech). */
function speakWav(text, file) {
  const ps = `Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer;
  $v = $s.GetInstalledVoices() | ? { $_.VoiceInfo.Culture.Name -like 'es*' } | select -First 1; if ($v) { $s.SelectVoice($v.VoiceInfo.Name) }
  $s.Rate = -1; $f = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(16000, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
  $s.SetOutputToWaveFile($env:GF_WAV, $f); $s.Speak($env:GF_TEXT); $s.Dispose()`
  const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { env: { ...process.env, GF_WAV: file, GF_TEXT: text } })
  if (r.status !== 0 || !existsSync(file)) throw new Error('No se pudo generar la voz: ' + r.stderr)
}
const silence = join(dataDir, 'silencio.wav')
{
  const pcm = Buffer.alloc(64000), h = Buffer.alloc(44)
  h.write('RIFF', 0); h.writeUInt32LE(36 + pcm.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22)
  h.writeUInt32LE(16000, 24); h.writeUInt32LE(32000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(pcm.length, 40)
  writeFileSync(silence, Buffer.concat([h, pcm]))
}
const exe = [join(root, 'node_modules/electron/dist/electron.exe'), resolve(root, '../gods-fam/node_modules/electron/dist/electron.exe')].find(existsSync)
const args = [join(root, 'out/main/index.js'), '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${silence}`, '--user-data-dir=' + join(dataDir, 'chromium')]
const app = await electron.launch({ executablePath: exe, args, cwd: root, env: { ...process.env, GODSFAM_DATA_DIR: dataDir, ELECTRON_RENDERER_URL: '', GF_NO_SPLASH: '1' } })
let code = 0
try {
  const page = await app.firstWindow()
  const heard = []
  page.on('console', (m) => { const x = /SION oyó: (.*?) →/.exec(m.text()); if (x) heard.push(x[1]) })
  page.on('pageerror', (e) => console.log('[error]', e.message.slice(0, 300)))
  await page.waitForSelector('.app', { timeout: 30000 })
  for (let i = 0; i < 3; i++) await page.keyboard.press('Escape')
  const inv = async (ch, ...a) => { const r = await page.evaluate(([c, x]) => window.gf.invoke(c, ...x), [ch, a]); if (!r.ok) throw new Error(ch + ': ' + JSON.stringify(r.error)); return r.data }
  if (process.env.GF_LAB_SETUP) await (await import(pathToFileURL(resolve(process.env.GF_LAB_SETUP)).href)).default({ page, inv })

  // puerto propio: el 8765 puede estar ocupado por el GOD'S FAM del usuario abierto (antes se acababa hablando con él: 401)
  await inv('remote:setPort', 20000 + Math.floor(Math.random() * 20000))
  const st = await inv('remote:setEnabled', true)
  if (!st.running) throw new Error('el servidor remoto no arrancó: ' + st.error)
  const base = `https://127.0.0.1:${st.port}`
  const login = await fetch(base + '/api/login', { method: 'POST', headers: { Origin: base, 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Laboratorio', pin: (await inv('settings:get')).remote.pin }) })
  const cookie = (login.headers.get('set-cookie') ?? '').split(';')[0]
  if (login.status !== 200) throw new Error(`entrar al remoto: ${login.status} ${await login.text()} · ajustes ${JSON.stringify((await inv('settings:get')).remote)} · estado ${JSON.stringify(st)}`)

  await page.click('.tb-sion-set')
  await page.waitForSelector('.sion-panel')
  await page.waitForFunction(() => document.querySelectorAll('.sion-panel select')[0]?.options.length > 1, null, { timeout: 10000 })
  const sel = await page.$$('.sion-panel select')
  await sel[0].selectOption(await sel[0].evaluate((s) => [...s.options].find((o) => o.value)?.value ?? ''))
  await page.click('.sion-switch input')
  await page.waitForFunction(() => /En espera|Error/.test(document.querySelector('.sion-state')?.textContent ?? ''), null, { timeout: 60000 })
  if (await page.isChecked('.sion-ears input[type=checkbox]').catch(() => false)) await page.click('.sion-ears input[type=checkbox]')
  await page.keyboard.press('Escape')
  await page.evaluate(() => { window.__s = []; setInterval(() => { const x = document.querySelector('.sion-orb-text')?.textContent; if (x && window.__s.at(-1) !== x) window.__s.push(x) }, 100) })

  // «listening» cuenta como listo: tras una pregunta, SION espera la respuesta (si se espera a que deje de escuchar, se pierde)
  const idle = () => page.waitForFunction(() => !/(processing|executing|speaking|waking)/.test(document.querySelector('[data-sion-status]')?.getAttribute('data-sion-status') ?? ''), null, { timeout: 30000 }).catch(() => {})
  let i = 0
  for (const p of phrases) {
    const wav = join(dataDir, `orden${++i}.wav`)
    speakWav(p, wav)
    await idle()
    await page.waitForTimeout(900)
    await page.evaluate(() => { window.__s = [] })
    const n = heard.length
    const r = await fetch(base + '/api/voice', { method: 'POST', headers: { Origin: base, Cookie: cookie, 'Content-Type': 'application/octet-stream' }, body: readFileSync(wav).subarray(44) })
    const end = Date.now() + 25000
    while (heard.length === n && Date.now() < end) await page.waitForTimeout(100)
    await page.waitForTimeout(2500)
    await idle()
    const said = (await page.evaluate(() => window.__s)).filter((x) => !/Escuchando|Pensando|Procesando/.test(x))
    console.log(`«${p}» → oyó «${heard[n] ?? '(nada)'}» → dijo: ${said.join(' | ') || '(nada)'}${r.status !== 200 ? ` [servidor ${r.status}]` : ''}`)
    await page.screenshot({ path: join(shots, `orden${i}.png`) }).catch(() => {})
  }
} catch (e) {
  console.log('✘ Error:', e.message)
  code = 1
} finally {
  await app.close().catch(() => {})
}
process.exit(code)
