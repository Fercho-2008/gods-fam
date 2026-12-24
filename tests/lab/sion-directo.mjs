// Laboratorio: le habla a SION en tiempo real por un micrófono simulado (archivo WAV en bucle, como un micrófono de verdad)
// y muestra qué oyó. Sirve para comprobar que una orden completa se hace al momento, sin juntar lo que se dice después.
// Uso: node tests/lab/sion-directo.mjs "Oye SION, proyecta Juan tres dieciséis, y luego sigo hablando de otra cosa"
// Datos aparte (nunca %APPDATA%).
import { _electron as electron } from 'playwright-core'
import { spawnSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '../..')
const phrases = process.argv.slice(2).length ? process.argv.slice(2) : ['Oye SION, proyecta Juan tres dieciséis, y además quiero decir otra cosa larga después']
const phrase = phrases.join(' / ')
const dataDir = mkdtempSync(join(tmpdir(), 'gf-directo-'))
const voice = join(dataDir, 'voz.wav')
const ps = `Add-Type -AssemblyName System.Speech; $s = New-Object System.Speech.Synthesis.SpeechSynthesizer;
$v = $s.GetInstalledVoices() | Where-Object { $_.VoiceInfo.Culture.Name -like 'es*' } | Select-Object -First 1; if ($v) { $s.SelectVoice($v.VoiceInfo.Name) }
$s.Rate = -1; $f = New-Object System.Speech.AudioFormat.SpeechAudioFormatInfo(16000, [System.Speech.AudioFormat.AudioBitsPerSample]::Sixteen, [System.Speech.AudioFormat.AudioChannel]::Mono)
$s.SetOutputToWaveFile($env:GF_WAV, $f); $s.Speak($env:GF_TEXT); $s.Dispose()`
// 6 s de silencio (mientras arranca el asistente), cada frase y 9 s de silencio tras cada una (para que conteste)
const parts = [Buffer.alloc(16000 * 2 * 6)]
for (const p of phrases) {
  spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-Command', ps], { env: { ...process.env, GF_WAV: voice, GF_TEXT: p } })
  parts.push(readFileSync(voice).subarray(44), Buffer.alloc(16000 * 2 * 9))
}
parts.push(Buffer.alloc(16000 * 2 * 12))
const body = Buffer.concat(parts)
const h = Buffer.alloc(44)
h.write('RIFF', 0); h.writeUInt32LE(36 + body.length, 4); h.write('WAVEfmt ', 8); h.writeUInt32LE(16, 16); h.writeUInt16LE(1, 20); h.writeUInt16LE(1, 22)
h.writeUInt32LE(16000, 24); h.writeUInt32LE(32000, 28); h.writeUInt16LE(2, 32); h.writeUInt16LE(16, 34); h.write('data', 36); h.writeUInt32LE(body.length, 40)
const mic = join(dataDir, 'mic.wav')
writeFileSync(mic, Buffer.concat([h, body]))

const app = await electron.launch({
  executablePath: join(root, 'node_modules/electron/dist/electron.exe'),
  args: [join(root, 'out/main/index.js'), '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${mic}`],
  cwd: root,
  env: { ...process.env, GODSFAM_DATA_DIR: dataDir, ELECTRON_RENDERER_URL: '', GF_NO_SPLASH: '1' }
})
let code = 1
try {
  const page = await app.firstWindow()
  const heard = []
  const said = []
  page.on('console', (m) => {
    const x = /SION oyó: (.*?) →/.exec(m.text())
    if (x) heard.push(x[1])
    const y = /SION responde: (.*)/.exec(m.text())
    if (y) said.push(y[1])
  })
  await page.waitForSelector('.app', { timeout: 30000 })
  for (let i = 0; i < 3; i++) await page.keyboard.press('Escape')
  await page.click('.tb-sion-set')
  await page.waitForSelector('.sion-panel')
  await page.waitForFunction(() => document.querySelectorAll('.sion-panel select')[0]?.options.length > 1, null, { timeout: 10000 })
  const sel = await page.$$('.sion-panel select')
  await sel[0].selectOption(await sel[0].evaluate((s) => [...s.options].find((o) => o.value)?.value ?? ''))
  await page.click('.sion-switch input')
  await page.keyboard.press('Escape')
  const end = Date.now() + 60000
  while (heard.length < phrases.length && Date.now() < end + phrases.length * 15000) await page.waitForTimeout(200)
  await page.waitForTimeout(4000)
  console.log(`Dicho: «${phrase}»`)
  console.log(`Oyó:   «${heard.join(' | ') || '(nada)'}»`)
  if (process.env.GF_LAB_CHECK) console.log('Comprobación:', JSON.stringify(await page.evaluate(new Function('return (' + process.env.GF_LAB_CHECK + ')()'))))
  console.log(`Dijo:  ${said.join(' | ') || '(nada)'}`)
  code = heard.length ? 0 : 1
} catch (e) {
  console.log('✘ Error:', e.message)
} finally {
  await app.close().catch(() => {})
}
process.exit(code)
