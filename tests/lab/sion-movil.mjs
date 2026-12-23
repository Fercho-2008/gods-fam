// Laboratorio: hablar con SION desde el móvil (GOD'S FAM SUNDAY) en la app real, con datos de prueba aparte.
// Uso: node tests/lab/sion-movil.mjs <wav 16 kHz mono con la orden, sin «oye»> <wav de silencio> [wav manos libres]
//      GF_PC_MIC=<wav>: lo que oye el micrófono del ORDENADOR (para comprobar que, hablando desde el móvil, no cuenta)
// Hace lo mismo que el móvil: entra con el PIN por https (certificado propio), envía el audio y mira qué pasa.
import { _electron as electron } from 'playwright-core'
import { mkdtempSync, existsSync, readFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import { X509Certificate } from 'node:crypto'

process.env.NODE_TLS_REJECT_UNAUTHORIZED = '0' // el certificado es propio (autofirmado), como en el móvil al aceptar el aviso
const root = resolve(import.meta.dirname, '../..')
const [wav, silence] = process.argv.slice(2)
const dataDir = mkdtempSync(join(tmpdir(), 'gf-movil-'))
const exe = [join(root, 'node_modules/electron/dist/electron.exe'), resolve(root, '../gods-fam/node_modules/electron/dist/electron.exe')].find(existsSync)
const args = [join(root, 'out/main/index.js'), '--use-fake-ui-for-media-stream', '--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${process.env.GF_PC_MIC || silence}`, '--user-data-dir=' + join(dataDir, 'chromium')]
const log = (...a) => console.log(...a)
let fails = 0
const check = (ok, what) => {
  log(ok ? '✔' : '✘', what)
  if (!ok) fails++
}

const app = await electron.launch({ executablePath: exe, args, cwd: root, env: { ...process.env, GODSFAM_DATA_DIR: dataDir, ELECTRON_RENDERER_URL: '', GF_NO_SPLASH: '1' } })
try {
  const page = await app.firstWindow()
  page.on('pageerror', (e) => log('[error]', e.message.slice(0, 300)))
  await page.waitForSelector('.app', { timeout: 30000 })
  for (let i = 0; i < 3; i++) await page.keyboard.press('Escape')
  const inv = (ch, ...a) => page.evaluate(([c, x]) => window.gf.invoke(c, ...x), [ch, a])
  await inv('songs:create', { title: 'Santo por siempre', lyrics: '[Verso 1]\nSanto, santo, santo\n\n[Coro]\nSanto por siempre' })

  // 1) Sunday encendido: ¿va cifrado?
  const st = (await inv('remote:setEnabled', true)).data
  check(st.running && st.secure, `Servidor Sunday cifrado (https) en el puerto ${st.port}`)
  const base = `https://127.0.0.1:${st.port}`
  check(existsSync(join(dataDir, 'remote', 'certificado.pem')), 'Certificado propio guardado en la carpeta de datos')
  const cert = new X509Certificate(readFileSync(join(dataDir, 'remote', 'certificado.pem')))
  log('   certificado:', cert.subject.replace(/\n/g, ', '), '· caduca', cert.validTo)

  // 2) Entrar como el móvil
  const H = { Origin: base, 'Content-Type': 'application/json' }
  const login = await fetch(base + '/api/login', { method: 'POST', headers: H, body: JSON.stringify({ name: 'Móvil de prueba', pin: st.pin }) })
  const cookie = (login.headers.get('set-cookie') ?? '').split(';')[0]
  check(login.status === 200 && /Secure/.test(login.headers.get('set-cookie') ?? ''), 'Entrar con el PIN (cookie segura)')
  const page1 = await fetch(base + '/', { headers: { Cookie: cookie } })
  check(page1.status === 200 && /<html/i.test(await page1.text()), 'La página del móvil se sirve por https')

  // 3) Con el asistente apagado, el ordenador lo dice
  const pcm = readFileSync(wav).subarray(44)
  const voice = () => fetch(base + '/api/voice', { method: 'POST', headers: { Origin: base, Cookie: cookie, 'Content-Type': 'application/octet-stream' }, body: pcm })
  check((await voice()).status === 503, 'Asistente apagado: responde «actívelo en el ordenador»')

  // 4) Encender SION (micrófono de prueba en silencio) y hablarle desde el «móvil»
  await page.click('.tb-sion-set')
  await page.waitForSelector('.sion-panel')
  await page.waitForFunction(() => document.querySelectorAll('.sion-panel select')[0]?.options.length > 1, null, { timeout: 10000 })
  const sel = await page.$$('.sion-panel select')
  const firstMic = await sel[0].evaluate((s) => [...s.options].find((o) => o.value)?.value ?? '')
  await sel[0].selectOption(firstMic)
  await page.click('.sion-switch input')
  await page.waitForFunction(() => /En espera|Error/.test(document.querySelector('.sion-state')?.textContent ?? ''), null, { timeout: 60000 })
  log('   asistente:', await page.textContent('.sion-state'))
  await page.keyboard.press('Escape')
  await page.evaluate(() => { window.__s = []; setInterval(() => { const x = document.querySelector('.sion-orb-text')?.textContent; if (x && window.__s.at(-1) !== x) window.__s.push(x) }, 100) })

  // el estado que recibe el móvil incluye al asistente
  const ctl = new AbortController()
  const ev = await fetch(base + '/api/events', { headers: { Cookie: cookie }, signal: ctl.signal })
  const reader = ev.body.getReader()
  let sse = ''
  const pump = (async () => { try { for (;;) { const { value, done } = await reader.read(); if (done) break; sse += new TextDecoder().decode(value) } } catch { /* cerrado */ } })()

  const t0 = Date.now()
  const r = await voice()
  check(r.status === 200, `Audio del móvil aceptado (${(pcm.length / 32000).toFixed(1)} s)`)
  await page.waitForFunction(() => /preparad|proyect|Perdone|entiendo/i.test(document.querySelector('.sion-orb-text')?.textContent ?? ''), null, { timeout: 20000 }).catch(() => {})
  log(`   respuesta en ${Date.now() - t0} ms:`, JSON.stringify(await page.evaluate(() => window.__s)))
  const prep = await page.evaluate(() => document.querySelector('.panel-head.prep')?.closest('.panel')?.textContent ?? '')
  check(/Santo por siempre/.test(prep), 'La canción dicha desde el móvil queda en Preparado')
  await page.waitForTimeout(600)
  ctl.abort()
  await pump
  const lastState = [...sse.matchAll(/event: state\ndata: (.+)\n/g)].map((m) => JSON.parse(m[1])).filter((s) => s.assistant).at(-1)
  check(!!lastState?.assistant?.name, `El móvil recibe al asistente: ${lastState?.assistant?.name} · «${lastState?.assistant?.text}»`)

  // 4a) Pulsar y hablar EN DIRECTO (como la página nueva del móvil): trozos de 250 ms mientras se mantiene pulsado
  await page.waitForFunction(() => !/Procesando|Escuchando/.test(document.querySelector('.sion-orb-text')?.textContent ?? ''), null, { timeout: 15000 }).catch(() => {})
  await page.waitForTimeout(2500)
  await page.evaluate(() => { window.__s = [] })
  {
    const send = (part, b) => fetch(base + '/api/voice-stream?ptt=' + part, { method: 'POST', headers: { Origin: base, Cookie: cookie, 'Content-Type': 'application/octet-stream' }, body: b })
    let ok = 0
    const t2 = Date.now()
    for (let i = 0; i < pcm.length; i += 8000) {
      if ((await send(i === 0 ? 'start' : 'more', pcm.subarray(i, i + 8000))).status === 200) ok++
      const wait = t2 + ((i + 8000) / 32000) * 1000 - Date.now()
      if (wait > 0) await new Promise((r) => setTimeout(r, wait))
    }
    const end = await send('end', Buffer.alloc(0))
    check(ok > 0 && end.status === 200, `Pulsar y hablar en directo: ${ok} trozos y el final aceptados`)
    await page.waitForFunction(() => /preparad|proyect|Perdone|entiendo/i.test(document.querySelector('.sion-orb-text')?.textContent ?? ''), null, { timeout: 20000 }).catch(() => {})
    const said = await page.evaluate(() => window.__s)
    log(`   pulsar y hablar: respuesta ${Date.now() - t2} ms tras empezar:`, JSON.stringify(said))
    check(said.some((x) => /preparad|proyect/i.test(x)) && !said.some((x) => /Perdone|entiendo/i.test(x)), 'El asistente entiende la orden del móvil (el micrófono del ordenador no se mezcla)')
  }

  // 4b) Manos libres: trozos de 250 ms a ritmo real, con «Oye SION» incluido
  if (process.argv[4]) {
    await page.waitForFunction(() => !/Procesando|Escuchando/.test(document.querySelector('.sion-orb-text')?.textContent ?? ''), null, { timeout: 15000 }).catch(() => {})
    await page.waitForTimeout(2500)
    await page.evaluate(() => { window.__s = [] })
    const stream = Buffer.concat([readFileSync(process.argv[4]).subarray(44), Buffer.alloc(16000 * 2 * 3)])
    const sendChunk = (b) => fetch(base + '/api/voice-stream', { method: 'POST', headers: { Origin: base, Cookie: cookie, 'Content-Type': 'application/octet-stream' }, body: b })
    let okChunks = 0
    const t1 = Date.now()
    for (let i = 0; i < stream.length; i += 8000) {
      if ((await sendChunk(stream.subarray(i, i + 8000))).status === 200) okChunks++
      const wait = t1 + ((i + 8000) / 32000) * 1000 - Date.now()
      if (wait > 0) await new Promise((r) => setTimeout(r, wait))
    }
    check(okChunks > 0, `Manos libres: ${okChunks} trozos aceptados`)
    await page.waitForFunction(() => /negro/i.test(document.querySelector('.sion-orb-text')?.textContent ?? ''), null, { timeout: 8000 }).catch(() => {})
    const said = await page.evaluate(() => window.__s)
    log('   manos libres dijo:', JSON.stringify(said))
    check(said.some((x) => /negro/i.test(x)), '«Oye SION, pasa a negro» por manos libres: pantalla en negro')
    // otro móvil a la vez: rechazado
    const l2 = await fetch(base + '/api/login', { method: 'POST', headers: H, body: JSON.stringify({ name: 'Otro', pin: st.pin }) })
    const c2 = (l2.headers.get('set-cookie') ?? '').split(';')[0]
    await sendChunk(Buffer.alloc(8000))
    const other = await fetch(base + '/api/voice-stream', { method: 'POST', headers: { Origin: base, Cookie: c2 }, body: Buffer.alloc(8000) })
    check(other.status === 409, 'Un segundo móvil en manos libres a la vez: rechazado')
  }

  // 5) Sin sesión no se acepta audio
  const anon = await fetch(base + '/api/voice', { method: 'POST', headers: { Origin: base, 'Content-Type': 'application/octet-stream' }, body: pcm })
  check(anon.status === 401, 'Sin PIN no se acepta audio')
  const big = await fetch(base + '/api/voice', { method: 'POST', headers: { Origin: base, Cookie: cookie }, body: Buffer.alloc(16000 * 2 * 20) }).catch(() => ({ status: 0 }))
  check(big.status !== 200, 'Audio de más de 15 s rechazado')
} finally {
  await app.close().catch(() => {})
}
log(fails ? `FALLOS: ${fails}` : 'TODO BIEN')
process.exit(fails ? 1 : 0)
