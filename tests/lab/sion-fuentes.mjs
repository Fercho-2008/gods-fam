// Laboratorio: SION prepara y proyecta FUENTES (cámaras, capturadora, OBS…) por su nombre, en la app real.
// Uso: node tests/lab/sion-fuentes.mjs <wav de silencio> <wav «prepara la cámara chicony»> <wav «proyecta la fuente obs»> [wav «la primera»] [«la segunda»] [«la tercera»]
// Si SION no entiende el nombre y ofrece las fuentes («¿Cuál?»), se le contesta desde el móvil con el número que toca.
// La orden se envía como «pulsar y hablar» desde el móvil (sin «Oye …»), igual que en GOD'S FAM SUNDAY.
import { _electron as electron } from 'playwright-core'
import { mkdtempSync, existsSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0'
const root = resolve(import.meta.dirname, '../..')
const [silence, o1, o2, ...ordWavs] = process.argv.slice(2)
const orders = [o1, o2]
const dataDir = mkdtempSync(join(tmpdir(), 'gf-fuentes-'))
const exe = [join(root, 'node_modules/electron/dist/electron.exe'), resolve(root, '../gods-fam/node_modules/electron/dist/electron.exe')].find(existsSync)
const args = [join(root, 'out/main/index.js'), '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${silence}`, '--user-data-dir=' + join(dataDir, 'chromium')]
let fails = 0
const check = (ok, what) => {
  console.log(ok ? '✔' : '✘', what)
  if (!ok) fails++
}
const app = await electron.launch({ executablePath: exe, args, cwd: root, env: { ...process.env, GODSFAM_DATA_DIR: dataDir, ELECTRON_RENDERER_URL: '', GF_NO_SPLASH: '1' } })
try {
  const page = await app.firstWindow()
  // lo que dice la ventana oculta del motor de voz (errores del reconocedor)
  const watch = (w) => w.on('console', (m) => { if (process.env.GF_DEBUG || /error|warn/i.test(m.type())) console.log('   [' + m.type() + ']', m.text().slice(0, 300)) })
  app.on('window', watch)
  for (const w of app.windows()) watch(w)
  page.on('pageerror', (e) => console.log('[error]', e.message.slice(0, 300)))
  await page.waitForSelector('.app', { timeout: 30000 })
  for (let i = 0; i < 3; i++) await page.keyboard.press('Escape')
  const inv = (ch, ...a) => page.evaluate(([c, x]) => window.gf.invoke(c, ...x), [ch, a])
  const feed = (name) => ({ name, videoDeviceId: null, videoLabel: name, audioDeviceId: null, audioLabel: '', width: null, height: null, fps: null, aspect: 'auto', volume: 1, muted: true })
  for (const n of ['Chicony USB 2.0 Camera', 'OBS Virtual Camera', 'Capturadora HDMI']) await inv('feeds:save', feed(n))
  await inv('songs:create', { title: 'Santo por siempre', lyrics: 'Santo, santo, santo' })

  const st = (await inv('remote:setEnabled', true)).data
  const base = `https://127.0.0.1:${st.port}`
  const login = await fetch(base + '/api/login', { method: 'POST', headers: { Origin: base, 'Content-Type': 'application/json' }, body: JSON.stringify({ name: 'Móvil', pin: st.pin }) })
  const cookie = (login.headers.get('set-cookie') ?? '').split(';')[0]

  await page.click('.tb-sion-set')
  await page.waitForFunction(() => document.querySelectorAll('.sion-panel select')[0]?.options.length > 1, null, { timeout: 10000 })
  const sel = await page.$$('.sion-panel select')
  await sel[0].selectOption(await sel[0].evaluate((s) => [...s.options].find((o) => o.value)?.value ?? ''))
  await page.click('.sion-switch input')
  await page.waitForFunction(() => /En espera|Error/.test(document.querySelector('.sion-state')?.textContent ?? ''), null, { timeout: 60000 })
  await page.keyboard.press('Escape')
  await page.evaluate(() => { window.__s = []; setInterval(() => { const x = document.querySelector('.sion-orb-text')?.textContent; if (x && window.__s.at(-1) !== x) window.__s.push(x) }, 100) })

  const talk = async (wav) => {
    const pcm = readFileSync(wav).subarray(44)
    const send = (part, b) => fetch(base + '/api/voice-stream?ptt=' + part, { method: 'POST', headers: { Origin: base, Cookie: cookie, 'Content-Type': 'application/octet-stream' }, body: b })
    const t0 = Date.now()
    for (let i = 0; i < pcm.length; i += 8000) {
      await send(i === 0 ? 'start' : 'more', pcm.subarray(i, i + 8000))
      const wait = t0 + ((i + 8000) / 32000) * 1000 - Date.now()
      if (wait > 0) await new Promise((r) => setTimeout(r, wait))
    }
    await send('end', Buffer.alloc(0))
  }
  /** Si pregunta «¿Cuál?», contesta desde el móvil con la posición de la fuente buscada. */
  const answer = async (wanted, re) => {
    await page.waitForFunction(() => window.__s.some((x) => /¿Cuál\?|preparad|Proyectando/.test(x)), null, { timeout: 5000 }).catch(() => {})
    const asked = await page.evaluate(() => window.__s.find((x) => /¿Cuál\?/.test(x)) ?? '')
    if (!asked || !ordWavs.length) return
    const parts = asked.split(';')
    const i = parts.findIndex((p) => p.includes(wanted))
    console.log('   pregunta:', asked, '→ contesta la opción', i + 1)
    if (i < 0) return
    await page.waitForFunction(() => /Escuchando/.test(document.querySelector('.sion-orb-text')?.textContent ?? ''), null, { timeout: 15000 }).catch(() => {})
    await page.evaluate(() => { window.__s = [] })
    await talk(ordWavs[i])
    await page.waitForFunction((r) => new RegExp(r, 'i').test(document.querySelector('.sion-orb-text')?.textContent ?? ''), re, { timeout: 20000 }).catch(() => {})
    console.log('   dijo:', JSON.stringify(await page.evaluate(() => window.__s)))
  }
  const panelText = (cls) => page.evaluate((c) => document.querySelector('.panel-head.' + c)?.closest('.panel')?.textContent ?? '', cls)

  // 1) «prepara la cámara chicony»
  await talk(orders[0])
  await page.waitForFunction(() => /preparad|encontrado|Perdone|varias|Cuál/i.test(document.querySelector('.sion-orb-text')?.textContent ?? ''), null, { timeout: 20000 }).catch(() => {})
  console.log('   dijo:', JSON.stringify(await page.evaluate(() => window.__s)))
  await answer('Chicony', 'preparad')
  check(/Chicony/.test(await panelText('prep')), '«Prepara la cámara chicony» → la fuente Chicony USB 2.0 Camera en Preparado')

  // 2) «proyecta la fuente obs» (tras responder «no» a «¿Lo proyecto?» con el botón Esc: se cancela la pregunta)
  await page.keyboard.press('Escape')
  await page.waitForTimeout(2500)
  await page.evaluate(() => { window.__s = [] })
  await talk(orders[1])
  await page.waitForFunction(() => /Proyectando|encontrado|Perdone|varias|Cuál/i.test(document.querySelector('.sion-orb-text')?.textContent ?? ''), null, { timeout: 20000 }).catch(() => {})
  console.log('   dijo:', JSON.stringify(await page.evaluate(() => window.__s)))
  await answer('OBS', 'Proyectando')
  check(/OBS Virtual Camera/.test(await panelText('live')), '«Proyecta la fuente obs» → OBS Virtual Camera en directo')
} finally {
  await app.close().catch(() => {})
}
console.log(fails ? `FALLOS: ${fails}` : 'TODO BIEN')
process.exit(fails ? 1 : 0)
