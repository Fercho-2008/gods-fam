// Laboratorio: SION aprende de los arreglos (0.6.0), con la cámara simulada de Chromium y datos aparte.
// 1) cámara en directo → se «desconecta» → SION avisa; 2) se vuelve a abrir → SION lo apunta en «Lo que recuerda»;
// 3) se desconecta otra vez → SION propone el arreglo aprendido; «sí» (escrito) → la vuelve a abrir.
// Uso: node tests/lab/sion-arreglos.mjs [carpeta capturas]
import { _electron as electron } from 'playwright-core'
import { mkdtempSync, existsSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { spawnSync } from 'node:child_process'
import { readFileSync } from 'node:fs'

process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'
function speakWav(text, file) {
  const ps = `Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer;
  $v = $s.GetInstalledVoices() | ? { $_.VoiceInfo.Culture.Name -like 'es*' } | select -First 1; if ($v) { $s.SelectVoice($v.VoiceInfo.Name) }
  $s.Rate = -1; $f = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(16000, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
  $s.SetOutputToWaveFile($env:GF_WAV, $f); $s.Speak($env:GF_TEXT); $s.Dispose()`
  const r = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { env: { ...process.env, GF_WAV: file, GF_TEXT: text } })
  if (r.status !== 0 || !existsSync(file)) throw new Error('No se pudo generar la voz')
}

const root = resolve(import.meta.dirname, '../..')
const [shots = tmpdir()] = process.argv.slice(2)
const dataDir = mkdtempSync(join(tmpdir(), 'gf-arreglos-'))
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

  const st = await inv('remote:setEnabled', true)
  const base = `https://127.0.0.1:${st.port}`
  const login = await fetch(base + '/api/login', { method: 'POST', headers: { Origin: base, 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Laboratorio', pin: st.pin }) })
  const cookie = (login.headers.get('set-cookie') ?? '').split(';')[0]
  let nw = 0
  const say = async (text) => { const wav = join(dataDir, `o${++nw}.wav`); speakWav(text, wav); await fetch(base + '/api/voice', { method: 'POST', headers: { Origin: base, Cookie: cookie, 'Content-Type': 'application/octet-stream' }, body: readFileSync(wav).subarray(44) }) }
  // SION encendido
  await page.click('.tb-sion-set')
  await page.waitForSelector('.sion-panel')
  await page.waitForFunction(() => document.querySelectorAll('.sion-panel select')[0]?.options.length > 1, null, { timeout: 10000 })
  const sel = await page.$$('.sion-panel select')
  await sel[0].selectOption(await sel[0].evaluate((s) => [...s.options].find((o) => o.value)?.value ?? ''))
  await page.click('.sion-switch input')
  await page.waitForFunction(() => /En espera|Error/.test(document.querySelector('.sion-state')?.textContent ?? ''), null, { timeout: 60000 })
  if (await page.isChecked('.sion-ears input[type=checkbox]').catch(() => false)) await page.click('.sion-ears input[type=checkbox]')
  await page.keyboard.press('Escape')
  page.on('console', (m) => /SION oyó|\[cámara\]|SION responde/.test(m.text()) && console.log('   ', m.text().slice(0, 120)))

  // cámara simulada en directo
  await page.click('.lib-tab:has-text("Medios")')
  await page.click('.media-side button:has-text("Fuentes")')
  await page.click('.lib-tools button:has-text("Nueva fuente")')
  await page.waitForFunction(() => document.querySelectorAll('#feed-dev option').length > 1)
  await page.fill('#feed-name', 'Cámara del púlpito')
  await page.click('.dialog button:has-text("Aceptar")')
  await page.waitForSelector('.feed-tile:has-text("Cámara del púlpito")')
  await page.click('.feed-tile')
  await page.dblclick('.feed-tile')
  await page.waitForFunction(() => (document.querySelector('.monitor.live .sv-feed video')?.videoWidth ?? 0) > 0, null, { timeout: 15000 })
  await page.evaluate(() => { window.__s = []; setInterval(() => { const x = document.querySelector('.sion-orb-text')?.textContent; if (x && window.__s.at(-1) !== x) window.__s.push(x) }, 100) })
  const unplug = () => page.evaluate(() => { for (const v of document.querySelectorAll('.monitor.live .sv-feed video')) for (const t of v.srcObject?.getVideoTracks() ?? []) t.dispatchEvent(new Event('ended')) })

  // 1) desconexión: aviso normal (todavía no sabe arreglarlo)
  await unplug()
  await page.waitForFunction(() => window.__s.some((x) => /Se ha desconectado la cámara/.test(x)), null, { timeout: 10000 }).catch(() => {})
  const s1 = await page.evaluate(() => window.__s)
  check(s1.some((x) => /^Se ha desconectado la cámara .+\.$/.test(x)), `Primer aviso: ${JSON.stringify(s1)}`)

  // 2) el operador la vuelve a abrir (orden escrita en el chat, igual que por voz) → vuelve la imagen → SION aprende
  await page.waitForTimeout(3000)
  await page.evaluate(() => { window.__s = [] })
  await say('vuelve a abrir la cámara')
  let mem = []
  for (let i = 0; i < 30 && !mem.some((m) => /^Arreglo aprendido/.test(m.text)); i++) { await page.waitForTimeout(500); mem = await inv('sion:memList') }
  check(mem.some((m) => /^Arreglo aprendido: si se desconecta la cámara «.+», volver a abrirla\.$/.test(m.text)), `Lo apunta en «Lo que recuerda»: ${JSON.stringify(mem.map((m) => m.text))}`)
  await page.waitForFunction(() => window.__s.some((x) => /Ya vuelve a verse|Sigue sin imagen/.test(x)), null, { timeout: 15000 }).catch(() => {})
  const s2 = await page.evaluate(() => window.__s)
  check(s2.some((x) => /Ya vuelve a verse/.test(x)), `Respuesta al volver a abrirla: ${JSON.stringify(s2)}`)

  // 3) se desconecta otra vez → propone el arreglo
  await page.waitForTimeout(3000)
  await page.evaluate(() => { window.__s = [] })
  await unplug()
  await page.waitForFunction(() => window.__s.some((x) => /¿Lo hago\?/.test(x)), null, { timeout: 10000 }).catch(() => {})
  const s3 = await page.evaluate(() => window.__s)
  check(s3.some((x) => /La última vez se arregló volviéndola a abrir\. ¿Lo hago\?/.test(x)), `Propone el arreglo aprendido: ${JSON.stringify(s3)}`)
  await page.waitForTimeout(1500)
  await page.evaluate(() => { window.__s = [] })
  await say('sí')
  await page.waitForFunction(() => window.__s.some((x) => /Ya vuelve a verse|Sigue sin imagen/.test(x)), null, { timeout: 15000 }).catch(() => {})
  const s4 = await page.evaluate(() => window.__s)
  check(s4.some((x) => /Ya vuelve a verse/.test(x)), `Con «sí» la vuelve a abrir: ${JSON.stringify(s4)}`)
  check((await page.evaluate(() => document.querySelector('.monitor.live .sv-feed video')?.videoWidth ?? 0)) > 0, 'La imagen de la cámara vuelve a verse en directo')
  check((await inv('sion:memList')).filter((m) => /^Arreglo aprendido/.test(m.text)).length === 1, 'No duplica lo aprendido')
  await page.screenshot({ path: join(shots, 'sion-arreglos.png') }).catch(() => {})
} catch (e) {
  console.log('✘ Error:', e.message)
  fails++
} finally {
  await app.close().catch(() => {})
}
console.log(fails ? `\n${fails} fallo(s)` : '\nTodo correcto')
process.exit(fails ? 1 : 0)
