// Laboratorio: esfera flotante de SION encima de otros programas (0.6.0 paso 2), en la app real con datos aparte.
// Uso: node tests/lab/sion-flotante.mjs <wav 16 kHz mono con una orden> [carpeta para capturas]
// Pone otra ventana delante de GOD'S FAM (como OBS), habla a SION desde el «móvil» y comprueba que la esfera sale encima,
// que no coge el foco ni los clics, y que desaparece al terminar y con GOD'S FAM delante.
import { _electron as electron } from 'playwright-core'
import { mkdtempSync, existsSync, readFileSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'
const root = resolve(import.meta.dirname, '../..')
const [wav, shots = tmpdir()] = process.argv.slice(2)
const dataDir = mkdtempSync(join(tmpdir(), 'gf-flota-'))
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
  await inv('songs:create', { title: 'Santo por siempre', lyrics: '[Verso 1]\nSanto, santo, santo' })
  const st = await inv('remote:setEnabled', true)
  const base = `https://127.0.0.1:${st.port}`
  const login = await fetch(base + '/api/login', { method: 'POST', headers: { Origin: base, 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Prueba', pin: st.pin }) })
  const cookie = (login.headers.get('set-cookie') ?? '').split(';')[0]

  await page.click('.tb-sion-set')
  await page.waitForSelector('.sion-panel')
  await page.waitForFunction(() => document.querySelectorAll('.sion-panel select')[0]?.options.length > 1, null, { timeout: 10000 })
  const sel = await page.$$('.sion-panel select')
  await sel[0].selectOption(await sel[0].evaluate((s) => [...s.options].find((o) => o.value)?.value ?? ''))
  await page.click('.sion-switch input')
  await page.waitForFunction(() => /En espera|Error/.test(document.querySelector('.sion-state')?.textContent ?? ''), null, { timeout: 60000 })
  await page.keyboard.press('Escape')

  const floatInfo = () => app.evaluate(({ BrowserWindow }) => {
    const w = BrowserWindow.getAllWindows().find((x) => x.getTitle() === 'SION' && !x.isDestroyed())
    return w ? { visible: w.isVisible(), top: w.isAlwaysOnTop(), focusable: w.isFocusable(), focused: w.isFocused(), bounds: w.getBounds() } : null
  })
  const say = () => fetch(base + '/api/voice', { method: 'POST', headers: { Origin: base, Cookie: cookie, 'Content-Type': 'application/octet-stream' }, body: readFileSync(wav).subarray(44) })

  // 1) Con GOD'S FAM delante: la esfera es la de dentro, la flotante no sale
  await page.bringToFront()
  await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((w) => w.getTitle() === "GOD'S FAM")?.focus())
  await page.waitForTimeout(500)
  await say()
  let sawInside = false
  let sawFloat = false
  for (let i = 0; i < 40; i++) {
    if (await page.locator('.sion-orb.in').count()) sawInside = true
    if ((await floatInfo())?.visible) sawFloat = true
    await page.waitForTimeout(150)
  }
  check(sawInside && !sawFloat, `GOD'S FAM delante: esfera dentro (${sawInside}) y sin flotante (${!sawFloat})`)
  await page.waitForFunction(() => /En espera/.test(document.querySelector('.tb-sion-set')?.title ?? 'En espera') && !document.querySelector('.sion-orb.in'), null, { timeout: 20000 }).catch(() => {})
  await page.waitForTimeout(1500)

  // 2) Otra ventana delante (como OBS): la esfera sale encima de todo
  await app.evaluate(({ BrowserWindow }) => {
    const w = new BrowserWindow({ width: 1100, height: 700, title: 'Otro programa', backgroundColor: '#20324a' })
    void w.loadURL('data:text/html,<body style="background:%2320324a;color:white;font:40px Arial;display:grid;place-items:center;height:100vh;margin:0">Otro programa (como OBS)</body>')
    w.focus()
  })
  await page.waitForTimeout(1200)
  check(!(await app.evaluate(({ BrowserWindow }) => BrowserWindow.getAllWindows().find((w) => w.getTitle() === "GOD'S FAM")?.isFocused())), 'GOD\'S FAM queda detrás (sin foco)')
  await say()
  let info = null
  let shot = null
  for (let i = 0; i < 60; i++) {
    info = await floatInfo()
    if (info?.visible) {
      await page.waitForTimeout(700)
      const img = await app.evaluate(async ({ BrowserWindow }) => {
        const w = BrowserWindow.getAllWindows().find((x) => x.getTitle() === 'SION')
        return w ? (await w.webContents.capturePage()).toPNG().toString('base64') : null
      })
      if (img) shot = join(shots, 'sion-flotante.png'), writeFileSync(shot, Buffer.from(img, 'base64'))
      // la pantalla entera tal como se ve (esfera encima del otro programa)
      const scr = await app.evaluate(async ({ desktopCapturer, screen }) => {
        const d = screen.getPrimaryDisplay().size
        const [s] = await desktopCapturer.getSources({ types: ['screen'], thumbnailSize: d })
        return s ? s.thumbnail.toPNG().toString('base64') : null
      })
      if (scr) writeFileSync(join(shots, 'sion-flotante-pantalla.png'), Buffer.from(scr, 'base64'))
      info = await floatInfo()
      break
    }
    await page.waitForTimeout(150)
  }
  check(!!info?.visible, 'Con otro programa delante, la esfera flotante aparece')
  check(!!info?.top && info.focusable === false && !info.focused, 'Siempre encima, sin coger el foco')
  const otherFocused = await app.evaluate(({ BrowserWindow }) => BrowserWindow.getFocusedWindow()?.getTitle() ?? '')
  check(otherFocused === 'Otro programa', `El foco sigue en el otro programa («${otherFocused}»)`)
  check(await page.locator('.sion-orb').count() === 0, 'La esfera de dentro no se pinta mientras tanto (no hay dos)')
  if (shot) console.log('   captura:', shot)
  // 3) Al terminar, desaparece
  let hidden = false
  for (let i = 0; i < 100 && !hidden; i++) {
    await page.waitForTimeout(200)
    hidden = !(await floatInfo())?.visible
  }
  check(hidden, 'Al terminar, la esfera flotante se esconde')
  // 4) Apagar el asistente: la ventana flotante se cierra (0 recursos)
  await inv('settings:update', { sion: { enabled: false } })
  await page.waitForTimeout(800)
  check((await floatInfo()) === null, 'Asistente apagado: la ventana flotante ya no existe')
} catch (e) {
  console.log('✘ Error:', e.message)
  fails++
} finally {
  await app.close().catch(() => {})
}
console.log(fails ? `\n${fails} fallo(s)` : '\nTodo correcto')
process.exit(fails ? 1 : 0)
