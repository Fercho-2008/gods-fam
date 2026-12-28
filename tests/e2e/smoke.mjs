// Prueba de humo de extremo a extremo: arranca la app REAL (Electron) y la maneja como un usuario.
// Uso: npm run build && npm run test:e2e   (en Linux sin pantalla: xvfb-run -a npm run test:e2e)
import { _electron as electron } from 'playwright-core'
import { existsSync, mkdtempSync, readdirSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { writeFakeEwb } from '../helpers/fakeEwb.ts'
import { parseEwb } from '../../src/database/bible/ewb.ts'
import { encodeGfb } from '../../src/database/bible/gfb.ts'
import { writeFileSync } from 'node:fs'
import { request as tlsRequest } from 'node:https'
import { request as plainRequest } from 'node:http'

/** GET a la proyección externa; con SSE espera a recibir el texto («view») y corta. */
function externalGet(port, path) {
  return new Promise((ok, ko) => {
    const r = plainRequest({ host: '127.0.0.1', port, path, headers: { host: `127.0.0.1:${port}` } }, (res) => {
      let body = ''
      res.on('data', (c) => {
        body += c
        if (path.startsWith('/api/events') && body.includes('event: view')) res.destroy(), ok(body)
      })
      res.on('end', () => ok(body))
    })
    r.on('error', ko)
    r.setTimeout(5000, () => r.destroy(new Error('sin respuesta')))
    r.end()
  })
}
// Sunday va cifrado con un certificado propio (autofirmado): el «móvil» de la prueba lo acepta, como al pulsar «Continuar»
const httpRequest = (o, cb) => tlsRequest({ ...o, rejectUnauthorized: false }, cb)

/** Petición al servidor de GOD'S FAM SUNDAY como si fuera el navegador del móvil. */
function http(port, method, path, { body, cookie } = {}) {
  return new Promise((resolve, reject) => {
    const data = body === undefined ? undefined : JSON.stringify(body)
    const headers = { Host: `127.0.0.1:${port}`, Origin: `https://127.0.0.1:${port}` }
    if (data) headers['Content-Type'] = 'application/json'
    if (cookie) headers.Cookie = cookie
    const req = httpRequest({ host: '127.0.0.1', port, method, path, headers }, (res) => {
      let text = ''
      res.on('data', (c) => (text += c))
      res.on('end', () => resolve({ status: res.statusCode, text, cookie: res.headers['set-cookie']?.[0]?.split(';')[0] }))
    })
    req.on('error', reject)
    if (data) req.write(data)
    req.end()
  })
}
function sse(port, cookie) {
  const got = []
  const req = httpRequest({ host: '127.0.0.1', port, path: '/api/events', headers: { Host: `127.0.0.1:${port}`, Cookie: cookie } }, (res) => {
    let buf = ''
    res.on('data', (c) => {
      buf += c
      let i
      while ((i = buf.indexOf('\n\n')) >= 0) {
        const block = buf.slice(0, i)
        buf = buf.slice(i + 2)
        const ev = /^event: (.+)$/m.exec(block)?.[1]
        const d = /^data: (.+)$/m.exec(block)?.[1]
        if (ev && d) got.push({ event: ev, data: JSON.parse(d) })
      }
    })
  })
  req.on('error', () => {})
  req.end()
  return { got, close: () => req.destroy() }
}
async function waitFor(f, what) {
  for (let i = 0; i < 150; i++) {
    if (f()) return
    await new Promise((r) => setTimeout(r, 50))
  }
  throw new Error('No llegó: ' + what)
}

const root = new URL('../../', import.meta.url).pathname.replace(/^\/(\w:)/, '$1')
/** PDF mínimo válido (una página 16:9 por texto) para probar la importación sin archivos externos. */
function tinyPdf(pages) {
  const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>']
  const kids = []
  for (const t of pages) {
    const stream = `BT /F1 72 Tf 120 260 Td (${t}) Tj ET`
    objs.push(`<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`)
    objs.push(`<< /Type /Page /Parent 2 0 R /MediaBox [0 0 960 540] /Resources << /Font << /F1 3 0 R >> >> /Contents ${objs.length} 0 R >>`)
    kids.push(`${objs.length} 0 R`)
  }
  objs[1] = `<< /Type /Pages /Kids [${kids.join(' ')}] /Count ${kids.length} >>`
  let out = '%PDF-1.4\n'
  const offs = objs.map((o, i) => {
    const at = out.length
    out += `${i + 1} 0 obj\n${o}\nendobj\n`
    return at
  })
  const xref = out.length
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + offs.map((o) => `${String(o).padStart(10, '0')} 00000 n \n`).join('')
  out += `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`
  return Buffer.from(out, 'latin1')
}

const dataDir = mkdtempSync(join(tmpdir(), 'godsfam-e2e-'))
const shotDir = process.env.GF_SHOTS || ''
const results = []
const step = async (name, fn) => {
  try {
    await fn()
    results.push(['✔', name])
  } catch (e) {
    results.push(['✘', name, e.message])
    // en GitHub Actions el fallo se ve en la página del resumen sin tener que entrar en los registros
    if (process.env.GITHUB_ACTIONS) console.log(`::error title=e2e: ${name.replace(/[\r\n:,]/g, ' ')}::${String(e.message).split('\n').slice(0, 6).join(' | ').replace(/[\r\n]/g, ' ')}`)
    throw e
  }
}

// Servidor local de versiones para GOD'S FAM UPDATE: las pruebas nunca salen a Internet («no hay versiones» = 404).
const feedServer = (await import('node:http')).createServer((req, res) => res.writeHead(404).end())
await new Promise((ok) => feedServer.listen(0, '127.0.0.1', ok))
feedServer.unref()
const FEED = `http://127.0.0.1:${feedServer.address().port}/releases`

async function launch() {
  const app = await electron.launch({
    args: [join(root, 'out/main/index.js'), '--use-fake-device-for-media-stream', '--use-fake-ui-for-media-stream', '--user-data-dir=' + join(dataDir, 'chromium'), ...(process.platform === 'linux' ? ['--no-sandbox'] : [])],
    cwd: root,
    env: { ...process.env, GODSFAM_DATA_DIR: dataDir, ELECTRON_RENDERER_URL: '', GF_NO_SPLASH: '1', GODSFAM_UPDATE_FEED: FEED, GODSFAM_MEDIA_FEED: FEED.replace(/releases$/, 'media') }
  })
  const page = await app.firstWindow()
  await page.setViewportSize({ width: 1600, height: 900 }).catch(() => {})
  await page.waitForSelector('.app', { timeout: 20000 })
  return { app, page }
}

let app
try {
  let page
  ;({ app, page } = await launch())
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))

  await step('arranca y muestra la interfaz principal', async () => {
    assert.match(await page.textContent('.brand'), /GOD'S FAM/)
    for (const m of ['Archivo', 'Editar', 'Ver', 'Insertar', 'Herramientas', 'Configuración', 'Ayuda'])
      assert.ok(await page.isVisible(`.menu-btn:has-text("${m}")`), m)
    assert.match(await page.textContent('.service-name'), /Culto/)
    const pkg = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8'))
    assert.equal(await page.textContent('.ver'), `v${pkg.version}`)
    assert.equal(await page.locator('.lib-tab').count(), 6)
    // primer arranque: guía rápida de 4 pasos; al terminar se guarda y ya no vuelve a salir
    await page.waitForSelector('.tour-card')
    for (const t of ['El servicio', 'Preparar', 'Proyectar', 'Negro']) {
      assert.match(await page.textContent('.tour-card h3'), new RegExp(t))
      await page.waitForSelector('.tour-spot', { timeout: 5000 })
      await page.click('.tour-card button.primary')
    }
    await page.waitForSelector('.tour', { state: 'detached' })
    await page.waitForFunction(async () => (await window.gf.invoke('settings:get')).data.ui.tourDone === true)
    // el asistente de canciones aparece después; «Ahora no» lo cierra sin tocar nada
    await page.waitForSelector('.sas')
    await page.click('.sas button:has-text("Ahora no")')
    await page.waitForSelector('.sas', { state: 'detached' })
  })

  await step('base de datos, carpeta de datos y copia de inicio creadas', async () => {
    assert.ok(existsSync(join(dataDir, 'data', 'godsfam.db')))
    assert.ok(readdirSync(join(dataDir, 'backups')).some((f) => f.includes('inicio')))
    assert.match(await page.getAttribute('.statusbar .st >> nth=0', 'aria-label'), /correcta · esquema v18/)
  })

  await step('el renderer no tiene acceso a Node y solo ve window.gf', async () => {
    const r = await page.evaluate(() => ({
      require: typeof globalThis.require,
      process: typeof globalThis.process,
      gf: Object.keys(window.gf).sort().join(',')
    }))
    assert.deepEqual(r, { require: 'undefined', process: 'undefined', gf: 'invoke,on,pathFor,platform' })
    const bad = await page.evaluate(() => window.gf.invoke('fs:readFile', '/etc/passwd').then(() => 'ok', (e) => e.message))
    assert.match(bad, /no permitido/)
  })

  await step('IPC rechaza datos no válidos', async () => {
    const r = await page.evaluate(() => window.gf.invoke('songs:create', { title: '' }))
    assert.equal(r.ok, false)
    assert.match(r.error, /título/i)
  })

  await step('modo offline: las peticiones a Internet desde la interfaz se bloquean', async () => {
    const r = await page.evaluate(() => fetch('https://example.com/').then(() => 'red', (e) => 'bloqueado:' + e.message))
    assert.match(r, /^bloqueado/)
  })

  await step('crear canción con el editor por diapositivas', async () => {
    await page.click('button:has-text("Nueva canción")')
    await page.fill('#se-title', 'Cuán Grande Es Él')
    await page.click('.se-tools button:has-text("Verso")')
    // mayúsculas automáticas: «señor» y «dios» se corrigen solas al escribir
    await page.keyboard.type('señor mi dios\nal contemplar los cielos')
    await page.click('.se-tools button:has-text("Coro")')
    await page.keyboard.type('Mi corazón entona la canción')
    await page.waitForFunction(() => document.querySelectorAll('.se-thumbs .thumb').length === 2)
    assert.match(await page.inputValue('.se-lyrics'), /^\[Verso 1\]\nSeñor mi Dios\nal contemplar los cielos\n\n\[Coro\]\nMi corazón/)
    // cada sección con su color (verso azul, coro morado)
    await page.waitForSelector('.se-thumbs .thumb .cap.sec-verso')
    await page.waitForSelector('.se-thumbs .thumb .cap.sec-coro')
    // Ctrl+Z deshace lo tecleado y luego el botón «Coro»; Ctrl+Mayús+Z lo rehace
    const full = await page.inputValue('.se-lyrics')
    await page.waitForTimeout(1000)
    await page.keyboard.press('Control+z')
    assert.match(await page.inputValue('.se-lyrics'), /\[Coro\]\n$/)
    await page.keyboard.press('Control+z')
    assert.doesNotMatch(await page.inputValue('.se-lyrics'), /Coro/)
    await page.keyboard.press('Control+Shift+z')
    await page.keyboard.press('Control+Shift+z')
    assert.equal(await page.inputValue('.se-lyrics'), full)
    // las etiquetas también van de color dentro de la letra
    await page.waitForSelector('.se-backdrop mark.sec-verso:has-text("[Verso 1]")')
    await page.waitForSelector('.se-backdrop mark.sec-coro')
    // «Función»: se selecciona un trozo y se etiqueta con un nombre nuevo
    await page.keyboard.press('Control+End')
    await page.keyboard.type('\n\nOh oh oh')
    await page.keyboard.press('Shift+Home')
    await page.click('.se-func-btn')
    await page.fill('.se-func input', 'interludio')
    await page.keyboard.press('Enter')
    assert.match(await page.inputValue('.se-lyrics'), /Mi corazón entona la canción\n\n\[Interludio\]\nOh oh oh$/)
    await page.waitForSelector('.se-backdrop mark.sec-otra:has-text("[Interludio]")')
    await page.waitForFunction(() => document.querySelectorAll('.se-thumbs .thumb').length === 3)
    if (shotDir) await page.screenshot({ path: join(shotDir, 'editor-funcion.png') })
    // se quita para no cambiar el resto de la prueba
    for (let i = 0; i < 8 && (await page.inputValue('.se-lyrics')) !== full; i++) await page.keyboard.press('Control+z')
    assert.equal(await page.inputValue('.se-lyrics'), full)
    // pegar una letra larga seguida: se divide sola en diapositivas, sin etiquetas
    await page.keyboard.press('Control+End')
    await page.evaluate(() => {
      const dt = new DataTransfer()
      dt.setData('text/plain', Array.from({ length: 10 }, (_, i) => `línea pegada ${i + 1}`).join('\n'))
      document.querySelector('.se-lyrics').dispatchEvent(new ClipboardEvent('paste', { clipboardData: dt, bubbles: true, cancelable: true }))
    })
    await page.waitForFunction(() => document.querySelectorAll('.se-thumbs .thumb').length === 5)
    assert.match(await page.inputValue('.se-lyrics'), /canción\n\nlínea pegada 1\nlínea pegada 2\nlínea pegada 3\n\nlínea pegada 4/)
    await page.keyboard.press('Control+z')
    assert.equal(await page.inputValue('.se-lyrics'), full)
    await page.click('.tabs-h button:has-text("Datos")')
    await page.fill('#se-author', 'Tradicional')
    await page.fill('#se-tags', 'adoración, clásico')
    await page.fill('#se-notes', 'Tono: Si bemol')
    await page.keyboard.press('Control+S')
    await page.waitForSelector('table.grid td:has-text("Cuán Grande Es Él")')
    // al guardar queda elegida y sus diapositivas aparecen en Preparado
    await page.waitForFunction(() => document.querySelectorAll('.thumbs.prep .thumb').length === 2)
    if (shotDir) {
      await page.click('table.grid td:has-text("Cuán Grande Es Él")')
      await page.click('.lib-tools button:has-text("Editar")')
      await page.waitForSelector('.se-thumbs .thumb')
      await page.screenshot({ path: join(shotDir, 'editor.png') })
      await page.click('.dialog button:has-text("Cancelar")')
    }
  })
  await step('búsqueda sin acentos', async () => {
    await page.click('button:has-text("Nueva canción")')
    await page.fill('.dialog input >> nth=0', 'Otra canción')
    await page.click('.dialog button:has-text("Guardar")')
    await page.waitForSelector('table.grid td:has-text("Otra canción")')
    await page.fill('.search input', 'corazon')
    await page.waitForFunction(() => document.querySelectorAll('table.grid tbody tr').length === 1)
    assert.match(await page.textContent('table.grid tbody'), /Cuán Grande/)
    await page.fill('.search input', '')
    await page.waitForFunction(() => document.querySelectorAll('table.grid tbody tr').length === 2)
  })

  await step('añadir al servicio (clic derecho), duplicar y quitar', async () => {
    await page.click('table.grid td:has-text("Cuán Grande Es Él")', { button: 'right' })
    await page.click('.ctxmenu button:has-text("Añadir al servicio")')
    await page.click('table.grid td:has-text("Otra canción")', { button: 'right' })
    await page.click('.ctxmenu button:has-text("Añadir al servicio")')
    await page.waitForFunction(() => document.querySelectorAll('.svc-item').length === 2)
    await page.click('.svc-item >> nth=0')
    await page.keyboard.press('Control+D')
    await page.waitForFunction(() => document.querySelectorAll('.svc-item').length === 3)
    await page.click('.svc-item >> nth=1')
    await page.keyboard.press('Delete')
    await page.waitForFunction(() => document.querySelectorAll('.svc-item').length === 2)
  })

  await step('reordenar el servicio arrastrando', async () => {
    await page.dragAndDrop('.svc-item >> nth=1', '.svc-item >> nth=0')
    await page.waitForFunction(() => document.querySelector('.svc-item .nm div')?.textContent === 'Otra canción')
  })

  await step('proyectar: Preparado → En directo → segunda ventana, teclas de directo', async () => {
    await page.click('table.grid td:has-text("Cuán Grande Es Él")')
    await page.waitForFunction(() => document.querySelectorAll('.thumbs.prep .thumb').length === 2)
    // botón grande «Enviar a directo» del centro de la barra
    await page.click('.toolbar .tb-golive')
    await page.waitForFunction(() => document.querySelectorAll('.thumbs.live .thumb').length === 2)
    const winP = app.waitForEvent('window')
    await page.keyboard.press('F5')
    const out = await winP
    await out.waitForSelector('.sv-text')
    assert.match(await out.textContent('.sv-text'), /Señor mi Dios/)
    // la ventana de proyección recibe también el aspecto de la letra (antes se perdía por el camino)
    await out.waitForSelector('.sv-stage.bv-sombra')
    // las vistas previas tienen la forma de la pantalla de proyección (no siempre 16:9)
    const shape = await page.evaluate(() => {
      const ar = getComputedStyle(document.documentElement).getPropertyValue('--out-ar').trim()
      const [w, h] = ar.split('/').map(Number)
      const m = document.querySelector('.monitor.live').getBoundingClientRect()
      return { want: w / h, got: m.width / m.height, ar }
    })
    const outSize = await out.evaluate(() => window.innerWidth / window.innerHeight)
    assert.ok(Math.abs(shape.want - outSize) < 0.02, `forma ${shape.ar} frente a la ventana ${outSize}`)
    assert.ok(Math.abs(shape.got - shape.want) < 0.03, `monitor ${shape.got} frente a ${shape.want}`)
    // con un proyector 4:3 las vistas previas pasan a 4:3 (se simula el aviso del proceso principal)
    const sendStatus = (w, h) =>
      app.evaluate(({ BrowserWindow }, [w, h]) => {
        const c = BrowserWindow.getAllWindows().find((x) => !x.webContents.getURL().includes('output.html'))
        c.webContents.send('output:status', { open: true, displayId: 1, displayLabel: 'Proyector', windowed: true, width: w, height: h })
      }, [w, h])
    await sendStatus(1024, 768)
    await page.waitForFunction(() => {
      const m = document.querySelector('.monitor.live').getBoundingClientRect()
      return Math.abs(m.width / m.height - 4 / 3) < 0.03
    })
    const real = await page.evaluate(() => window.gf.invoke('output:status'))
    await sendStatus(real.data.width, real.data.height)
    await page.waitForSelector('.live-state.on')
    await page.keyboard.press('ArrowRight')
    await out.waitForFunction(() => document.querySelector('.sv-text')?.textContent?.includes('Mi corazón'))
    await page.keyboard.press('B')
    await out.waitForSelector('.sv-stage.mode-black')
    // con transición: el texto se desvanece y desaparece del todo al acabar el fundido
    await out.waitForFunction(() => document.querySelectorAll('.sv-text').length === 0)
    await page.keyboard.press('B')
    await out.waitForSelector('.sv-text')
    if (shotDir) {
      await page.screenshot({ path: join(shotDir, 'live.png') })
      await out.screenshot({ path: join(shotDir, 'output.png') })
    }
    // con una sola pantalla, Esc en la proyección vuelve al programa
    await out.keyboard.press('Escape').catch(() => {}) // la ventana se cierra durante la pulsación
    await page.waitForSelector('.live-state:not(.on)')
  })

  await step('Biblia: importar .ewb, ir a Juan 3:16, añadir al servicio y proyectar', async () => {
    const ewb = join(dataDir, 'prueba.ewb')
    const chap3 = Array.from({ length: 17 }, (_, i) => `Texto de prueba del versiculo ${i + 1}.`)
    writeFakeEwb(ewb, 'Biblia de Prueba', 'BPR', [
      { number: 1, name: 'Génesis', abbrev: 'Gn', alt: 'Gen', chapters: [['En el principio de prueba.']] },
      { number: 43, name: 'Juan', abbrev: 'Jn', alt: 'Jua', chapters: [['a'], ['b'], chap3] }
    ])
    await app.evaluate(({ dialog }, p) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [p] }) }, ewb)
    await page.click('.lib-tab:has-text("Biblia")')
    await page.click('button:has-text("Importar Biblias")')
    await page.waitForSelector('.bible-tabs .btab.on')
    // al entrar: Génesis 1:1 marcado
    await page.waitForSelector('.vr.sel:has-text("En el principio")')
    // el cuadro muestra la cita actual; libros y capítulos ocultos por defecto
    await page.waitForFunction(() => document.querySelector('.search input.bible-ref')?.value === 'Génesis 1:1')
    assert.equal(await page.locator('.bcol.books').count(), 0)
    assert.equal(await page.locator('.bcol.chapters').count(), 0)
    // como en los programas clásicos: «ju» se completa a «Juan», Espacio pasa al capítulo, Espacio pasa al versículo
    // clic sobre el libro: queda seleccionado (el clic elige la casilla que hay debajo, como en EasyWorship)
    await page.click('.search input.bible-ref', { position: { x: 20, y: 10 } })
    // (como EasyWorship: las letras cambian solo el libro, el capítulo y el versículo se quedan hasta que se escriben)
    await page.keyboard.type('ju')
    assert.equal(await page.inputValue('.search input'), 'Juan 1:1')
    await page.keyboard.press('Space')
    await page.keyboard.type('3')
    assert.equal(await page.inputValue('.search input'), 'Juan 3:1')
    await page.keyboard.press('Space')
    await page.keyboard.type('16')
    assert.equal(await page.inputValue('.search input'), 'Juan 3:16')
    // Intro: sale directamente en la pantalla (En directo)
    await page.keyboard.press('Enter')
    await page.waitForSelector('.vr.sel:has-text("versiculo 16")')
    await page.waitForFunction(() => document.querySelector('.panel-head.live .sub')?.textContent?.includes('Juan 3:16'))
    await page.waitForFunction(() => document.querySelector('.panel-head.prep .sub')?.textContent?.includes('Juan 3:16'))
    // tras Intro queda el libro seleccionado: «gen» + Intro → Génesis 1:1 (libro nuevo = 1:1, como EasyWorship)
    await page.keyboard.type('gen')
    await page.keyboard.press('Enter')
    await page.waitForFunction(() => document.querySelector('.panel-head.live .sub')?.textContent?.includes('Génesis 1:1'))
    assert.equal(await page.inputValue('.search input'), 'Génesis 1:1')
    // el cuadro nunca se vacía (Suprimir no hace nada); se vuelve a Juan 3:16 con sus tres casillas
    await page.keyboard.press('Delete')
    assert.equal(await page.inputValue('.search input'), 'Génesis 1:1')
    await page.keyboard.type('ju')
    await page.keyboard.press('Space')
    await page.keyboard.type('3')
    await page.keyboard.press('Space')
    await page.keyboard.type('16')
    await page.keyboard.press('Enter')
    await page.waitForFunction(() => document.querySelector('.panel-head.live .sub')?.textContent?.includes('Juan 3:16'))
    await page.waitForSelector('.vr.sel:has-text("versiculo 16")')
    await page.click('.vr:has-text("versiculo 17")', { modifiers: ['Shift'] })
    await page.waitForFunction(() => document.querySelector('.panel-head.prep .sub')?.textContent?.includes('Juan 3:16-17'))
    await page.click('.lib-tools button:has-text("Añadir al servicio")')
    await page.waitForSelector('.svc-item:has-text("Juan 3:16-17")')
    await page.click('button:has-text("Proyectar ahora")')
    await page.waitForFunction(() => document.querySelector('.panel-head.live .sub')?.textContent?.includes('Juan 3:16-17'))
    await page.waitForSelector('.monitor.live .sv-ref:has-text("Juan 3:16 (BPR)")')
    await page.waitForSelector('.monitor.live .sv-stage.bv-sombra')
    // con un versículo elegido, lo que se teclee va directo al cuadro de cita (sin hacer clic en él)
    await page.click('.vr:has-text("versiculo 15")')
    await page.keyboard.type('gen')
    // como EasyWorship: las tres casillas siguen ahí y al cambiar de libro se pone 1:1
    assert.equal(await page.inputValue('.search input.bible-ref'), 'Génesis 1:1')
    assert.equal(await page.evaluate(() => document.activeElement?.className), 'bible-ref')
    await page.keyboard.press('Escape')
    await page.click('.vr:has-text("versiculo 16")')
    // la B no puso la pantalla en negro: se escribió en el cuadro
    await page.keyboard.type('b')
    assert.notEqual(await page.getAttribute('.toolbar .tb-btn:has-text("Negro")', 'class'), 'tb-btn active')
    // modo cita: unas palabras no se buscan (sin accidentes)
    await page.fill('.search input.bible-ref', 'texto de prueba')
    await page.keyboard.press('Enter')
    await page.waitForSelector('.bcol.verses .empty:has-text("no es una cita")')
    assert.equal(await page.locator('.vr.hit').count(), 0)
    // la lupa pasa a buscar palabras; el icono de la Biblia vuelve a las citas
    await page.click('.bible-mode')
    await page.keyboard.type('versiculo 12')
    await page.keyboard.press('Enter')
    await page.waitForSelector('.vr.hit:has-text("versiculo 12")')
    await page.click('.bible-mode')
    await page.waitForFunction(() => document.querySelectorAll('.vr.hit').length === 0)
    assert.match(await page.inputValue('.search input.bible-ref'), /^Juan 3:16/)
    if (shotDir) await page.screenshot({ path: join(shotDir, 'bible.png') })
    // los otros aspectos se eligen en Ajustes y se ven al momento en Preparado
    for (const st of ['franja', 'limpio', 'contorno', 'sombra']) {
      await page.keyboard.press('Control+,')
      await page.selectOption('#set-bstyle', st)
      await page.click('.dialog button:has-text("Cerrar")')
      await page.waitForSelector(`.monitor.prep .sv-stage.bv-${st}`)
      if (shotDir && st !== 'sombra') await page.locator('.monitor.prep').screenshot({ path: join(shotDir, `bible-${st}.png`) })
    }
    // posición del texto: arriba deja libre la parte baja de la pantalla
    for (const pos of ['top', 'bottom', 'center']) {
      await page.keyboard.press('Control+,')
      await page.selectOption('#set-tpos', pos)
      await page.click('.dialog button:has-text("Cerrar")')
      await page.waitForSelector(`.monitor.prep .sv-stage.pos-${pos}`)
      const r = await page.evaluate(() => {
        const st = document.querySelector('.monitor.prep .sv-stage').getBoundingClientRect()
        const tx = document.querySelector('.monitor.prep .sv-text').getBoundingClientRect()
        return { top: (tx.top - st.top) / st.height, bottom: (tx.bottom - st.top) / st.height }
      })
      if (pos === 'top') assert.ok(r.bottom < 0.6, `arriba: el texto llega al ${Math.round(r.bottom * 100)} %`)
      if (pos === 'bottom') assert.ok(r.top > 0.4, `abajo: el texto empieza en el ${Math.round(r.top * 100)} %`)
      if (shotDir && pos !== 'center') await page.locator('.monitor.prep').screenshot({ path: join(shotDir, `pos-${pos}.png`) })
    }
    await page.click('.lib-tab:has-text("Canciones")')
  })

  await step('INSIGHT: búsqueda por temas, texto de la Biblia local, añadir varios en orden sin duplicados, cerrar', async () => {
    await page.click('.lib-tab:has-text("Biblia")')
    await page.click('.bible-insight')
    await page.waitForSelector('.insight .in-chip')
    // por significado: «nacer de nuevo» → Juan 3:3-7 (el texto sale de la Biblia instalada)
    await page.fill('.in-search input', 'nacer de nuevo')
    await page.press('.in-search input', 'Enter')
    const res = (ref) => page.locator('.in-res', { has: page.locator('.in-ref', { hasText: new RegExp('^' + ref + '$') }) })
    await res('Juan 3:3-7').locator('.in-text:has-text("Texto de prueba del versiculo 3")').waitFor()
    // lo que no está en esta Biblia se indica, nunca se inventa
    await page.waitForSelector('.in-res .in-miss')
    await res('Juan 3:3-7').locator('.in-pick').click()
    await page.fill('.in-search input', 'el amor de Dios')
    await page.press('.in-search input', 'Enter')
    await res('Juan 3:16').locator('.in-text').waitFor()
    await res('Juan 3:16').locator('.in-pick').click()
    assert.equal(await res('Juan 3:16').locator('.in-pick').textContent(), '2')
    // volver a la búsqueda anterior y conceptos relacionados
    assert.ok(await page.locator('.in-back').count())
    assert.ok(await page.locator('.in-related .in-chip').count())
    const before = await page.evaluate(async () => (await window.gf.invoke('services:current')).data.items.length)
    await page.click('.in-foot button:has-text("Añadir al servicio")')
    await page.click('.in-foot button:has-text("Sí, añadir")')
    await page.waitForFunction((n) => window.gf.invoke('services:current').then((r) => r.data.items.length === n + 2), before)
    const items = await page.evaluate(async () => (await window.gf.invoke('services:current')).data.items.map((i) => i.title))
    assert.deepEqual(items.slice(-2), ['Juan 3:3-7 (BPR)', 'Juan 3:16 (BPR)'])
    // ya está en el servicio: no se puede añadir otra vez por accidente
    await page.waitForSelector('.in-res button:has-text("En el servicio")')
    assert.ok(await res('Juan 3:16').locator('button:has-text("En el servicio")').isDisabled())
    // un concepto relacionado hace una búsqueda nueva
    const topicBefore = await page.textContent('.in-found')
    await page.click('.in-related .in-chip >> nth=0')
    await page.waitForFunction((t) => document.querySelector('.in-found')?.textContent !== t, topicBefore)
    if (shotDir) await page.screenshot({ path: join(shotDir, 'insight.png') })
    await page.keyboard.press('Escape')
    await page.waitForSelector('.insight', { state: 'detached' })
    // el buscador de siempre sigue funcionando
    assert.ok(await page.locator('.search input.bible-ref').count())
  })

  await step('arrastrar de las bibliotecas al panel Servicio, en el sitio donde se suelta', async () => {
    const titles = () => page.evaluate(async () => (await window.gf.invoke('services:current')).data.items.map((i) => i.title))
    const n = (await titles()).length
    // un versículo de la Biblia, soltado encima del primer elemento → queda el primero
    await page.dragAndDrop('.bcol .vr >> nth=0', '.svc-item >> nth=0')
    await page.waitForFunction((n) => document.querySelectorAll('.svc-item').length === n + 1, n)
    // la Biblia sigue donde se quedó (al cambiar de pestaña no vuelve a Génesis): el primero de la lista es el capítulo 1 de ese libro
    const first = (await titles())[0]
    assert.match(first, / 1:1 \(BPR\)$/)
    // una canción, soltada encima del segundo → queda la segunda
    await page.click('.lib-tab:has-text("Canciones")')
    await page.dragAndDrop('table.grid tr.r:has-text("Otra canción")', '.svc-item >> nth=1')
    await page.waitForFunction((n) => document.querySelectorAll('.svc-item').length === n + 2, n)
    const t = await titles()
    assert.equal(t[1], 'Otra canción')
    assert.equal(t[0], first)
    // se quitan para no cambiar los pasos siguientes
    for (let k = 0; k < 2; k++) {
      await page.hover('.svc-item >> nth=0')
      await page.click('.svc-item >> nth=0 >> .acts .danger')
    }
    await page.waitForFunction((n) => document.querySelectorAll('.svc-item').length === n, n)
    await page.click('.svc-item:has-text("Juan 3:16-17")')
    await page.waitForSelector('.thumbs.prep .thumb')
  })

  await step('Fondo: añadir una imagen desde el botón Fondo, verla en directo y en la biblioteca', async () => {
    const img = join(root, 'resources', 'icon.png')
    await app.evaluate(({ dialog }, p) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [p] }) }, img)
    await page.click('.bgpick .tb-btn')
    await page.click('.bgtile.add')
    // el fondo nuevo se ve primero en Preparado (aún no en la pantalla) y pasa con «Enviar a directo»
    await page.waitForSelector('.monitor.prep .sv-bg')
    await page.waitForSelector('.pending-bg')
    assert.equal(await page.locator('.monitor.live .sv-bg').count(), 0)
    await page.keyboard.press('Escape')
    await page.click('.toolbar .tb-golive')
    // la imagen se sirve por gfmedia:// y se carga de verdad en el monitor de En directo
    await page.waitForFunction(() => {
      const im = document.querySelector('.monitor.live .sv-bg')
      return im instanceof HTMLImageElement && im.complete && im.naturalWidth > 0
    })
    if (shotDir) await page.screenshot({ path: join(shotDir, 'fondo.png') })
    await page.keyboard.press('Escape')
    await page.click('.lib-tab:has-text("Fondos")')
    // aplicado a canciones y Biblia: marcas en la miniatura y en los fondos por defecto
    await page.waitForFunction(() => document.querySelectorAll('.mgrid .bgtile .badges span').length === 2)
    assert.equal(await page.locator('.bgdefaults .bgslot .nm').first().textContent(), 'icon')
    if (shotDir) await page.screenshot({ path: join(shotDir, 'fondos-tab.png') })
    // «Ninguno» quita los dos; clic derecho → «por defecto en versículos» pone solo el de la Biblia
    await page.click('.bgpick .tb-btn')
    await page.click('.bgpop .bgtile:has-text("Ninguno")')
    await page.waitForFunction(() => document.querySelectorAll('.mgrid .badges span').length === 0)
    await page.click('.bgpop .bgtile[title^="icon"]', { button: 'right' })
    if (shotDir) await page.screenshot({ path: join(shotDir, 'fondo-menu.png') })
    await page.click('.ctxmenu button:has-text("Establecer por defecto en versículos")')
    await page.waitForFunction(() => document.querySelectorAll('.mgrid .badges span').length === 1)
    assert.equal(await page.getAttribute('.mgrid .badges span', 'title'), 'Fondo por defecto de los versículos')
    // y en la biblioteca, clic derecho → «por defecto en canciones»
    await page.keyboard.press('Escape')
    await page.click('.mgrid .bgtile', { button: 'right' })
    await page.click('.ctxmenu button:has-text("Establecer por defecto en canciones")')
    await page.waitForFunction(() => document.querySelectorAll('.mgrid .badges span').length === 2)
    // vuelve a dejar solo el de versículos para el paso del editor
    await page.click('.bgpick .tb-btn')
    await page.click('.bgpop .bgtile:has-text("Ninguno")')
    await page.click('.bgpop .bgtile[title^="icon"]', { button: 'right' })
    await page.click('.ctxmenu button:has-text("Establecer por defecto en versículos")')
    await page.waitForFunction(() => document.querySelectorAll('.mgrid .badges span').length === 1)
    await page.keyboard.press('Escape')
    await page.click('.toolbar .tb-golive')
    await page.waitForSelector('.monitor.live .sv-bg')
    // un id inventado no da acceso a ningún archivo
    const st = await page.evaluate(() => fetch('gfmedia://no-existe/').then((r) => r.status, () => 'error'))
    assert.ok(st === 404 || st === 'error')
    await page.click('.lib-tab:has-text("Canciones")')
  })

  await step('Medios: vídeo con sonido como elemento del servicio, con pausa y volumen', async () => {
    // vídeo de prueba (2,5 s con imagen y un tono) grabado en la propia app
    const b64 = await page.evaluate(async () => {
      const c = document.createElement('canvas')
      c.width = 320
      c.height = 180
      const g = c.getContext('2d')
      const ac = new AudioContext()
      const osc = ac.createOscillator()
      const dst = ac.createMediaStreamDestination()
      // tono casi inaudible: la pista de audio existe, pero no molesta al probar
      const quiet = ac.createGain()
      quiet.gain.value = 0.002
      osc.connect(quiet)
      quiet.connect(dst)
      osc.start()
      const stream = new MediaStream([...c.captureStream(25).getVideoTracks(), ...dst.stream.getAudioTracks()])
      const rec = new MediaRecorder(stream, { mimeType: 'video/webm' })
      const chunks = []
      rec.ondataavailable = (e) => chunks.push(e.data)
      const stopped = new Promise((r) => (rec.onstop = r))
      let f = 0
      const t = setInterval(() => {
        g.fillStyle = f++ % 2 ? '#b30d0c' : '#ffffff'
        g.fillRect(0, 0, 320, 180)
      }, 60)
      rec.start()
      await new Promise((r) => setTimeout(r, 2500))
      rec.stop()
      await stopped
      clearInterval(t)
      osc.stop()
      await ac.close()
      const u = new Uint8Array(await new Blob(chunks).arrayBuffer())
      let s = ''
      for (let i = 0; i < u.length; i++) s += String.fromCharCode(u[i])
      return btoa(s)
    })
    const vid = join(dataDir, 'prueba-video.webm')
    writeFileSync(vid, Buffer.from(b64, 'base64'))
    await app.evaluate(({ dialog }, p) => { dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [p] }) }, vid)
    // pestaña Medios con Vídeos e Imágenes en el lateral
    await page.click('.lib-tab:has-text("Medios")')
    // Temporizadores está en el lateral de Medios
    await page.click('.media-side button:has-text("Temporizadores")')
    await page.waitForSelector('.media-main .tm-add')
    await page.click('.media-side button:has-text("Vídeos")')
    await page.click('.lib-tools button:has-text("Añadir vídeos")')
    // el vídeo se sirve por trozos (Range): puede saltar a cualquier momento sin leer el archivo entero
    const vidId = await page.evaluate(async () => (await window.gf.invoke('media:list', 'video', 'media')).data[0].id)
    const rg = await app.evaluate(async ({ net }, id) => {
      const r = await net.fetch(`gfmedia://${id}/`, { headers: { Range: 'bytes=0-9' } })
      return { status: r.status, range: r.headers.get('content-range'), len: (await r.arrayBuffer()).byteLength }
    }, vidId)
    assert.equal(rg.status, 206)
    assert.match(rg.range, /^bytes 0-9\/\d+$/)
    assert.equal(rg.len, 10)
    // clic = a Preparado
    await page.click('.mgrid .bgtile:has-text("prueba-video")')
    await page.waitForSelector('.monitor.prep video.sv-media')
    assert.match(await page.textContent('.thumbs.prep .sr-head'), /Vídeo/)
    // añadir al servicio
    const n = await page.locator('.svc-item').count()
    await page.click('.lib-tools button:has-text("Añadir al servicio")')
    await page.waitForFunction((k) => document.querySelectorAll('.svc-item').length === k + 1, n)
    // con la proyección abierta, suena SOLO en la ventana de proyección; En directo es una copia muda
    const winP = app.waitForEvent('window')
    await page.keyboard.press('F5')
    const out = await winP
    await page.dblclick('.mgrid .bgtile:has-text("prueba-video")')
    await out.waitForSelector('video.sv-media')
    await out.waitForFunction(() => {
      const v = document.querySelector('video.sv-media')
      return v && !v.muted && !v.paused && v.currentTime > 0.2
    })
    assert.equal(await page.evaluate(() => document.querySelector('.monitor.live video.sv-media').muted), true)
    // pausa y volumen desde En directo
    await page.click('.vctl button[title="Pausa"]')
    await out.waitForFunction(() => document.querySelector('video.sv-media').paused)
    await page.fill('.vctl input[aria-label="Volumen"]', '40')
    await out.waitForFunction(() => Math.abs(document.querySelector('video.sv-media').volume - 0.4) < 0.01)
    // línea de tiempo: se arrastra y, al soltar, la pantalla salta a ese momento (en pausa sigue en pausa)
    await page.waitForFunction(() => Number(document.querySelector('.out-area:has(.monitor.live) .tline input')?.max) > 1.6 && !document.querySelector('.out-area:has(.monitor.live) .tline input').disabled)
    await page.fill('.out-area:has(.monitor.live) .tline input', '1.5')
    await page.press('.out-area:has(.monitor.live) .tline input', 'Shift')
    await out.waitForFunction(() => Math.abs(document.querySelector('video.sv-media').currentTime - 1.5) < 0.3 && document.querySelector('video.sv-media').paused)
    await page.click('.vctl button[title="Reproducir"]')
    await out.waitForFunction(() => !document.querySelector('video.sv-media').paused)
    if (shotDir) await page.screenshot({ path: join(shotDir, 'medios-video.png') })
    // por defecto «una sola vez»: al terminar se queda en el último fotograma (no vuelve a empezar)
    await out.waitForFunction(() => {
      const v = document.querySelector('video.sv-media')
      return v.ended && !v.loop && v.currentTime > 1
    }, null, { timeout: 15000 })
    assert.equal(await out.locator('video.sv-media').count(), 1)
    // clic derecho: iconos (sin letras) de una vez / en bucle
    await page.click('.mgrid .bgtile:has-text("prueba-video")', { button: 'right' })
    assert.equal(await page.getAttribute('.ctx-icons button.on', 'title'), 'Una sola vez (al terminar se queda en el último fotograma)')
    assert.equal((await page.textContent('.ctx-icons')).trim(), '')
    if (shotDir) await page.screenshot({ path: join(shotDir, 'medios-bucle-menu.png') })
    await page.click('.ctx-icons button[title="En bucle"]')
    await page.waitForSelector('.mgrid .bgtile:has-text("prueba-video") .loop-badge')
    await page.dblclick('.mgrid .bgtile:has-text("prueba-video")')
    await out.waitForFunction(() => document.querySelector('video.sv-media')?.loop === true)
    // se guarda: vuelve a «una sola vez» para no dejar el vídeo sonando
    await page.click('.mgrid .bgtile:has-text("prueba-video")', { button: 'right' })
    await page.click('.ctx-icons button[title^="Una sola vez"]')
    await page.waitForFunction(() => !document.querySelector('.mgrid .loop-badge'))
    // ajuste a la pantalla desde el clic derecho: por defecto «Ampliar» (llena sin deformar); «Estirar» llega a la proyección
    assert.equal(await out.evaluate(() => getComputedStyle(document.querySelector('video.sv-media')).objectFit), 'cover')
    await page.click('.mgrid .bgtile:has-text("prueba-video")', { button: 'right' })
    assert.match(await page.getAttribute('.ctx-icons >> nth=1 >> button.on', 'title'), /^Ampliar/)
    await page.click('.ctx-icons button[title^="Estirar"]')
    await out.waitForFunction(() => getComputedStyle(document.querySelector('video.sv-media')).objectFit === 'fill')
    // el mismo vídeo como fondo va siempre sin sonido
    assert.equal(await page.evaluate(() => [...document.querySelectorAll('video.sv-bg')].filter((v) => !v.muted).length), 0)
    await page.fill('.vctl input[aria-label="Volumen"]', '100')
    // Medios y Fondos son bibliotecas separadas: la imagen añadida como fondo no sale en Medios
    assert.equal(await page.locator('.ctxmenu').count(), 0)
    await page.click('.mgrid .bgtile:has-text("prueba-video")', { button: 'right' })
    assert.equal(await page.locator('.ctxmenu button:has-text("Establecer por defecto")').count(), 0)
    await page.click('.ctxmenu button:has-text("Añadir a fondos")')
    await page.click('.media-side button:has-text("Imágenes")')
    await page.waitForSelector('.lib-main .empty')
    assert.equal(await page.locator('.mgrid .bgtile:has-text("icon")').count(), 0)
    await page.click('.lib-tab:has-text("Fondos")')
    await page.waitForSelector('.mgrid .bgtile:has-text("prueba-video")')
    await page.waitForSelector('.mgrid .bgtile:has-text("icon")')
    await out.keyboard.press('Escape').catch(() => {})
    await page.waitForSelector('.live-state:not(.on)')
    // sin proyección, el sonido sale del monitor de En directo
    await page.waitForFunction(() => document.querySelector('.monitor.live video.sv-media')?.muted === false)
    // Fondos: tamaño de los iconos con clic derecho en el hueco (por defecto medianos)
    await page.waitForSelector('.mgrid.v-medium')
    const body = await page.locator('.lib-main .panel-body').boundingBox()
    await page.mouse.click(body.x + 30, body.y + body.height - 15, { button: 'right' })
    await page.click('.ctxmenu button:has-text("Iconos pequeños")')
    await page.waitForSelector('.mgrid.v-small')
    // cambiar el nombre en la propia miniatura
    await page.click('.mgrid .bgtile:has-text("prueba-video")', { button: 'right' })
    await page.click('.ctxmenu button:has-text("Cambiar nombre")')
    await page.fill('.bgtile .nm-edit', 'Vídeo de bienvenida')
    await page.keyboard.press('Enter')
    await page.waitForSelector('.mgrid .bgtile .nm:has-text("Vídeo de bienvenida")')
    // elegir el fotograma de la miniatura
    await page.click('.mgrid .bgtile:has-text("Vídeo de bienvenida")', { button: 'right' })
    await page.click('.ctxmenu button:has-text("Elegir miniatura")')
    await page.waitForSelector('.thumbpick video')
    await page.waitForFunction(() => Number(document.querySelector('.thumbpick input').max) > 1)
    await page.fill('.thumbpick input[type="range"]', '1.2')
    await page.click('.dialog button:has-text("Usar este fotograma")')
    // la miniatura es un fotograma fijo (imagen ligera) sacado en ese momento del vídeo
    await page.waitForFunction(() => { const e = document.querySelector('.mgrid .bgtile [data-at="1.2"]'); return e?.tagName === 'IMG' && e.getAttribute('src')?.startsWith('blob:') })
    await page.mouse.click(body.x + 30, body.y + body.height - 15, { button: 'right' })
    await page.click('.ctxmenu button:has-text("Iconos medianos")')
    await page.click('.lib-tab:has-text("Canciones")')
  })

  await step('Fuentes: crear una cámara con vista previa en vivo, proyectarla y añadirla al servicio', async () => {
    // cámara simulada de Chromium (--use-fake-device-for-media-stream)
    await page.click('.lib-tab:has-text("Medios")')
    await page.click('.media-side button:has-text("Fuentes")')
    await page.click('.lib-tools button:has-text("Nueva fuente")')
    await page.waitForFunction(() => document.querySelectorAll('#feed-dev option').length > 1)
    // la vista previa muestra la imagen de la cámara
    await page.waitForFunction(() => (document.querySelector('.feed-screen video')?.videoWidth ?? 0) > 0, null, { timeout: 15000 })
    await page.selectOption('#feed-ar', '4:3')
    await page.fill('#feed-name', 'Cámara del púlpito')
    await page.click('.dialog button:has-text("Aceptar")')
    await page.waitForSelector('.feed-tile:has-text("Cámara del púlpito")')
    // clic = Preparado con la imagen en vivo (y la miniatura elegida también), doble clic = en directo
    await page.click('.feed-tile')
    await page.waitForFunction(() => (document.querySelector('.monitor.prep .sv-feed video')?.videoWidth ?? 0) > 0, null, { timeout: 15000 })
    await page.waitForFunction(() => (document.querySelector('.feed-tile.sel video')?.videoWidth ?? 0) > 0, null, { timeout: 15000 })
    // las miniaturas de la lista no abren la cámara
    assert.equal(await page.locator('.sr-ico .feed-video').count(), 0)
    await page.dblclick('.feed-tile')
    await page.waitForFunction(() => (document.querySelector('.monitor.live .sv-feed video')?.videoWidth ?? 0) > 0, null, { timeout: 15000 })
    // por defecto llena la pantalla sin deformar; con la forma 4:3 forzada, el vídeo cubre todo el hueco
    const cover = await page.evaluate(() => {
      const box = document.querySelector('.monitor.live .feed-video').getBoundingClientRect()
      const v = document.querySelector('.monitor.live .feed-video video').getBoundingClientRect()
      return v.width >= box.width - 1 && v.height >= box.height - 1
    })
    assert.ok(cover, 'la cámara debe llenar la pantalla')
    // clic derecho → Mantener
    await page.click('.feed-tile', { button: 'right' })
    assert.match(await page.getAttribute('.ctx-icons button.on', 'title'), /^Ampliar/)
    await page.click('.ctx-icons button[title^="Mantener"]')
    await page.waitForFunction(() => {
      const box = document.querySelector('.monitor.live .feed-video')?.getBoundingClientRect()
      const v = document.querySelector('.monitor.live .feed-video video')?.getBoundingClientRect()
      if (!box || !v) return false
      // si la pantalla y la cámara tienen la misma forma (en GitHub la pantalla es 4:3, como la cámara simulada),
      // «Mantener» y «Ampliar» se ven igual: basta con que el vídeo quepa dentro
      if (Math.abs(box.width / box.height - v.width / v.height) < 0.02) return v.width <= box.width + 1 && v.height <= box.height + 1
      return v.width < box.width - 2 || v.height < box.height - 2
    })
    // editar: se guarda y sigue en la lista
    await page.click('.feed-tile', { button: 'right' })
    await page.click('.ctxmenu button:has-text("Editar")')
    assert.equal(await page.inputValue('#feed-ar'), '4:3')
    await page.click('.dialog button:has-text("Cancelar")')
    const n = await page.locator('.svc-item').count()
    await page.click('.lib-tools button:has-text("Añadir al servicio")')
    await page.waitForSelector('.svc-item:has-text("Cámara del púlpito")')
    assert.equal(await page.locator('.svc-item').count(), n + 1)
    await page.keyboard.press('c')
    await page.click('.lib-tab:has-text("Canciones")')
  })

  await step('Temporizadores: crear con el editor, proyectar, pausar, añadir al servicio y fondo propio', async () => {
    await page.click('.lib-tab:has-text("Medios")')
    await page.click('.media-side button:has-text("Temporizadores")')
    await page.click('.tm-add')
    await page.fill('#tm-name', 'Antes del culto')
    await page.fill('#tm-title', 'Comenzamos en')
    await page.click('.tm-quick button:has-text("1′")')
    await page.click('.tm-style[title="Tarjetas"]')
    await page.waitForSelector('.tm-screen .tv-flip')
    await page.click('.dialog button:has-text("Aceptar")')
    await page.waitForSelector('.tm-tile:has-text("Antes del culto")')
    // clic = Preparado quieto en 1:00; doble clic = en directo, contando
    await page.click('.tm-tile')
    await page.waitForFunction(() => document.querySelector('.monitor.prep .tv')?.getAttribute('aria-label') === '1:00')
    await page.dblclick('.tm-tile')
    await page.waitForFunction(() => /^0:5\d$/.test(document.querySelector('.monitor.live .tv')?.getAttribute('aria-label') ?? ''), null, { timeout: 5000 })
    assert.ok(await page.locator('.monitor.live .tv-title:has-text("Comenzamos en")').count())
    // pausa: el número deja de cambiar
    await page.click('.tctl button[title="Pausa"]')
    const a = await page.getAttribute('.monitor.live .tv', 'aria-label')
    await page.waitForTimeout(1300)
    assert.equal(await page.getAttribute('.monitor.live .tv', 'aria-label'), a)
    await page.click('.tctl button[title="Seguir"]')
    await page.click('.tctl button[title="Añadir un minuto"]')
    await page.waitForFunction(() => /^1:5\d$/.test(document.querySelector('.monitor.live .tv')?.getAttribute('aria-label') ?? ''))
    const n = await page.locator('.svc-item').count()
    await page.click('.lib-tools button:has-text("Añadir al servicio")')
    await page.waitForFunction((k) => document.querySelectorAll('.svc-item').length === k + 1, n)
    // fondo por defecto de los temporizadores desde la pestaña Fondos
    await page.click('.lib-tab:has-text("Fondos")')
    await page.click('.mgrid .bgtile >> nth=0')
    await page.click('.lib-tools button:has-text("Temporizadores")')
    await page.waitForFunction(() => [...document.querySelectorAll('.bgdefaults .bgslot')].some((s) => s.textContent.includes('temporizadores') && !s.textContent.includes('Ninguno')))
    await page.keyboard.press('c')
    await page.click('.lib-tab:has-text("Canciones")')
  })

  await step('editor: fondo propio para una diapositiva de la canción', async () => {
    await page.click('table.grid td:has-text("Cuán Grande Es Él")')
    await page.click('.lib-tools button:has-text("Editar")')
    await page.click('.se-thumbs .thumb >> nth=1')
    await page.click('#se-bg-slide')
    await page.click('.se-bgs .bgpop .bgtile:has-text("icon")')
    await page.waitForSelector('.se-thumbs .thumb >> nth=1 >> .own-bg')
    assert.equal(await page.locator('.se-thumbs .own-bg').count(), 1)
    if (shotDir) await page.screenshot({ path: join(shotDir, 'editor-fondo.png') })
    await page.click('.dialog button:has-text("Guardar")')
    await page.waitForSelector('.dialog', { state: 'detached' })
    // en Preparado solo la segunda diapositiva lleva fondo (el general de canciones es «Ninguno»)
    await page.waitForFunction(() => {
      const t = document.querySelectorAll('.thumbs.prep .thumb')
      return t.length === 2 && !t[0].querySelector('.sv-bg') && !!t[1].querySelector('.sv-bg')
    })
  })

  await step('configuración: pantallas detectadas y elección guardada', async () => {
    await page.keyboard.press('Control+,')
    await page.click('.tabs-h button:has-text("Pantallas")')
    assert.ok((await page.locator('.disp').count()) >= 1)
    const id = await page.locator('.disp').count()
    assert.ok(id >= 1)
    const first = await page.locator('select >> nth=0').locator('option >> nth=1').getAttribute('value')
    await page.selectOption('select >> nth=0', first)
    await page.waitForFunction(() => [...document.querySelectorAll('.statusbar .st')].some((e) => /Proyección: /.test(e.getAttribute('aria-label') ?? '') && !/sin asignar/.test(e.getAttribute('aria-label') ?? '')))
    await page.click('.tabs-h button:has-text("General")')
    assert.equal(await page.evaluate(() => document.documentElement.dataset.look), 'mac')
    await page.click('.tabs-h button:has-text("Copias")')
    await page.click('.dialog button:has-text("Crear copia ahora")')
    await page.waitForSelector('.dialog td:has-text("manual")')
    if (shotDir) await page.screenshot({ path: join(shotDir, 'settings.png') })
    await page.keyboard.press('Escape')
  })

  await step('GOD\'S FAM CHECK: informe con niveles, estado del equipo, nada se modifica y se puede desactivar al iniciar', async () => {
    const before = await page.evaluate(async () => JSON.stringify((await window.gf.invoke('services:current')).data.items))
    await page.click('.tb-check')
    await page.waitForSelector('.ck-hero')
    await page.waitForFunction(() => !document.querySelector('.ck-state')?.textContent.includes('Comprobando'), null, { timeout: 30000 })
    for (const h of ['Errores críticos', 'Advertencias', 'Recomendaciones']) assert.ok(await page.locator(`.ck-sec h3:has-text("${h}")`).count())
    // la fuente de prueba (cámara falsa) responde: no debe salir «no responde»
    assert.equal(await page.locator('.ck-title:has-text("no responde")').count(), 0)
    await page.click('.dialog-foot button:has-text("Volver a comprobar"), .dialog button:has-text("Volver a comprobar")')
    await page.waitForFunction(() => !document.querySelector('.ck-state')?.textContent.includes('Comprobando'), null, { timeout: 30000 })
    if (shotDir) await page.screenshot({ path: join(shotDir, 'check.png') })
    await page.keyboard.press('Escape')
    assert.equal(await page.evaluate(async () => JSON.stringify((await window.gf.invoke('services:current')).data.items)), before)
    // desactivar la comprobación al iniciar (se recuerda)
    await page.keyboard.press('Control+,')
    await page.click('.tabs-h button:has-text("Comprobación")')
    await page.click('#set-check-start')
    await page.waitForFunction(async () => (await window.gf.invoke('settings:get')).data.check.onStartup === false)
    await page.keyboard.press('Escape')
  })

  await step('GOD\'S FAM SUNDAY: el botón Sunday abre la ventana con el QR (y lo enciende) y se elige qué sale en el móvil', async () => {
    const port = 19000 + Math.floor(Math.random() * 3000)
    globalThis.gfPort = port
    await page.evaluate((p) => window.gf.invoke('remote:setPort', p), port)
    await page.click('.svc-item:has-text("Cuán Grande Es Él")')
    await page.waitForSelector('.thumbs.prep .thumb')
    await page.click('.toolbar .tb-golive')
    await page.waitForFunction(() => document.querySelector('.panel-head.live .sub')?.textContent === 'Cuán Grande Es Él')
    assert.equal(await page.locator('.sunday:not(.sun-phone .sunday)').count(), 0, 'ya no hay pantalla Sunday aparte')
    await page.click('.toolbar .tb-sunday')
    await page.waitForSelector('.sun-dialog')
    await page.waitForFunction(async () => (await window.gf.invoke('remote:status')).data.running)
    // vista previa del móvil con lo que hay en directo
    await page.screenshot({ path: 'C:/Users/82sev/AppData/Local/Temp/claude/s/107279671581/scratchpad/ck/e2e-sun.png' })
    await page.waitForSelector('.sun-phone .sd-screen.live .sd-screen-title:has-text("Cuán Grande Es Él")')
    // configuración rápida «Solo pasar diapositivas»: el móvil se queda con lo justo
    await page.click('.sun-presets button:has-text("Solo pasar")')
    await page.waitForFunction(async () => (await window.gf.invoke('settings:get')).data.remote.layout.white === false)
    assert.equal(await page.locator('.sun-phone .sd-mode:has-text("Blanco")').count(), 0)
    assert.equal(await page.locator('.sun-phone .sd-service').count(), 0)
    assert.ok(await page.locator('.sun-phone .sd-arrow').count())
    if (shotDir) await page.screenshot({ path: join(shotDir, 'sunday-ventana.png') })
    await page.click('.sun-presets button:has-text("Completo")')
    await page.waitForFunction(async () => (await window.gf.invoke('settings:get')).data.remote.layout.white === true)
    await page.keyboard.press('Escape')
  })

  await step('GOD\'S FAM SUNDAY remoto: PIN, entrar desde «el móvil», órdenes reales, estado en tiempo real, lo quitado no se acepta, desconectar y apagar', async () => {
    const port = globalThis.gfPort
    const pin = await page.evaluate(async () => (await window.gf.invoke('settings:get')).data.remote.pin)
    assert.match(pin, /^\d{6}$/)
    const home = await http(port, 'GET', '/')
    assert.equal(home.status, 200)
    assert.match(home.text, /GOD'S FAM SUNDAY/)
    assert.equal((await http(port, 'POST', '/api/login', { body: { pin: pin === '000000' ? '111111' : '000000', name: 'Intruso' } })).status, 401)
    const login = await http(port, 'POST', '/api/login', { body: { pin, name: 'Prueba e2e' } })
    assert.equal(login.status, 200)
    const ev = sse(port, login.cookie)
    await waitFor(() => ev.got.some((e) => e.event === 'state' && e.data.live?.title === 'Cuán Grande Es Él'), 'estado con la canción en directo')
    await page.click('.toolbar .tb-sunday')
    await page.waitForSelector('.rs-dev.on:has-text("Prueba e2e")')
    if (shotDir) await page.screenshot({ path: join(shotDir, 'sunday-remoto-ajustes.png') })
    await page.keyboard.press('Escape')
    let n = 0
    const act = (action) => http(port, 'POST', '/api/action', { body: { id: 'e2e-orden-' + ++n, action }, cookie: login.cookie })
    assert.equal((await act({ type: 'mode', mode: 'black' })).status, 200)
    await waitFor(() => ev.got.some((e) => e.event === 'state' && e.data.mode === 'black'), 'modo negro')
    await page.waitForSelector('.toolbar .tb-btn.active:has-text("Negro")')
    assert.equal((await act({ type: 'mode', mode: 'black' })).status, 200)
    await waitFor(() => ev.got.at(-1)?.data.mode === 'show', 'volver a mostrar')
    const slides = ev.got.filter((e) => e.event === 'state').at(-1).data.live.slides.length
    if (slides > 1) {
      assert.equal((await act({ type: 'next' })).status, 200)
      await waitFor(() => ev.got.filter((e) => e.event === 'state').at(-1)?.data.live?.index === 1, 'diapositiva siguiente')
      await act({ type: 'prev' })
      await waitFor(() => ev.got.filter((e) => e.event === 'state').at(-1)?.data.live?.index === 0, 'diapositiva anterior')
    }
    // quitar «Negro» del móvil: el móvil lo sabe al momento y el ordenador ya no lo acepta
    await page.click('.toolbar .tb-sunday')
    await page.click('.sun-toggles input[data-layout="black"]')
    await waitFor(() => ev.got.some((e) => e.event === 'me' && e.data.layout?.black === false), 'el móvil recibe el cambio')
    assert.equal((await act({ type: 'mode', mode: 'black' })).status, 403)
    await page.click('.sun-toggles input[data-layout="black"]')
    await page.waitForFunction(async () => (await window.gf.invoke('settings:get')).data.remote.layout.black === true)
    // desconectar desde el ordenador
    await page.click('.rs-dev button:has-text("Desconectar")')
    await waitFor(() => ev.got.some((e) => e.event === 'bye'), 'aviso de desconexión')
    assert.equal((await http(port, 'GET', '/api/me', { cookie: login.cookie })).status, 401)
    ev.close()
    // apagar: deja de escuchar
    await page.click('#set-remote')
    await page.waitForFunction(async () => !(await window.gf.invoke('remote:status')).data.running)
    await assert.rejects(http(port, 'GET', '/'))
    await page.keyboard.press('Escape')
  })

  await step('GOD\'S FAM UPDATE: Ajustes → Actualizaciones muestra la versión, busca (servidor local sin versiones → al día) y guarda las opciones', async () => {
    await page.keyboard.press('Control+,')
    await page.click('.tabs-h button:has-text("Actualizaciones")')
    await page.waitForSelector('.up-head:has-text("GOD\'S FAM UPDATE")')
    const v = await page.evaluate(async () => (await window.gf.invoke('app:info')).data.version)
    assert.equal(await page.textContent('.up-ver'), v)
    await page.click('#up-check')
    await page.waitForSelector('.up-state:has-text("está al día")')
    // canal estable por defecto; la búsqueda automática se puede quitar
    assert.equal(await page.isChecked('#up-beta'), false)
    await page.click('#up-auto')
    await page.waitForFunction(async () => (await window.gf.invoke('settings:get')).data.updates.checkOnStartup === false)
    await page.click('#up-auto')
    if (shotDir) await page.screenshot({ path: join(shotDir, 'update-ajustes.png') })
    await page.keyboard.press('Escape')
  })

  await step('Fondos: clic derecho «Usar como logo», se ve al pulsar Logo, y «Volver al logo de GOD\'S FAM»', async () => {
    await page.click('.lib-tab:has-text("Fondos")')
    const tile = page.locator('.bgtile.big').filter({ has: page.locator('img') }).first()
    await tile.click({ button: 'right' })
    await page.click('.ctxmenu button:has-text("Usar como logo")')
    await page.waitForFunction(async () => (await window.gf.invoke('settings:get')).data.projection.logoId !== null)
    await page.waitForSelector('.bgtile .badge-logo')
    await page.click('.toolbar .tb-btn:has-text("Logo")')
    await page.waitForSelector('.monitor.live .sv-logo-img')
    if (shotDir) await page.screenshot({ path: join(shotDir, 'logo-propio.png') })
    await page.click('.toolbar .tb-btn:has-text("Logo")')
    await tile.click({ button: 'right' })
    await page.click('.ctxmenu button:has-text("Volver al logo")')
    await page.waitForFunction(async () => (await window.gf.invoke('settings:get')).data.projection.logoId === null)
    assert.equal(await page.locator('.bgtile .badge-logo').count(), 0)
    await page.click('.lib-tab:has-text("Canciones")')
  })

  await step('Alertas: escribir y mostrar encima de lo proyectado, guardar, lanzar desde la barra y quitar', async () => {
    await page.click('.lib-tab:has-text("Alertas")')
    await page.fill('#al-text', 'Padres de Lucas, acudan a la guardería')
    await page.waitForSelector('.al-screen .ov-alert.scroll')
    await page.click('.al-show')
    await page.waitForSelector('.monitor.live .ov-alert:has-text("Padres de Lucas")')
    const st = await page.evaluate(async () => (await window.gf.invoke('output:get')).data)
    assert.equal(st.alert?.text, 'Padres de Lucas, acudan a la guardería')
    if (shotDir) await page.screenshot({ path: join(shotDir, 'alertas.png') })
    await page.click('.al-hide')
    await page.waitForFunction(() => !document.querySelector('.monitor.live .ov-alert'))
    // franja fija guardada con nombre; se lanza desde el botón Alertas de la barra
    await page.click('.al-grid .seg button:has-text("Franja fija")')
    await page.fill('#al-name', 'Guardería')
    await page.click('.al .lib-tools button:has-text("Guardar")')
    await page.waitForSelector('.al-row:has-text("Guardería")')
    await page.click('.toolbar .tb-alert')
    await page.click('.ovpop-item:has-text("Guardería")')
    await page.waitForSelector('.monitor.live .ov-alert.fixed')
    await page.waitForSelector('.toolbar .tb-alert.active')
    await page.click('.toolbar .tb-alert')
    await page.click('.ovpop-now')
    await page.waitForFunction(() => !document.querySelector('.monitor.live .ov-alert'))
  })

  await step('Reloj: encender en una esquina, cambiar a cuenta atrás y esquina (se guarda), apagar', async () => {
    await page.click('.toolbar .tb-clock')
    await page.waitForSelector('.monitor.live .ov-clock.br')
    assert.match(await page.textContent('.monitor.live .ov-clock'), /^\d\d:\d\d$/)
    await page.click('.toolbar .tb-caret')
    await page.click('.clockpop .seg button:has-text("Cuenta atrás")')
    await page.click('.clockpop .ck-pos.tl')
    await page.waitForSelector('.monitor.live .ov-clock.tl:has-text("Empezamos en")')
    if (shotDir) await page.screenshot({ path: join(shotDir, 'reloj.png') })
    await page.waitForFunction(async () => (await window.gf.invoke('settings:get')).data.clock.pos === 'tl')
    await page.keyboard.press('Escape')
    await page.click('.toolbar .tb-clock')
    await page.waitForFunction(() => !document.querySelector('.monitor.live .ov-clock'))
  })

  await step('Presentaciones: importar un PDF (lector de Windows), verlo en Preparado, proyectarlo y añadirlo al servicio', async () => {
    await page.click('.lib-tab:has-text("Presentaciones")')
    await page.waitForSelector('.pr-empty')
    if (process.platform !== 'win32') return
    const pdf = join(dataDir, 'anuncios.pdf')
    writeFileSync(pdf, tinyPdf(['Bienvenidos', 'Anuncios']))
    await app.evaluate(({ dialog }, f) => {
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [f] })
    }, pdf)
    await page.click('.pr-empty button:has-text("Importar")')
    await page.waitForSelector('.pr-tile:has-text("anuncios")', { timeout: 60_000 })
    assert.match(await page.textContent('.pr-tile'), /2 diapositivas/)
    await page.waitForFunction(() => document.querySelectorAll('.thumbs.prep .thumb').length === 2)
    // la imagen se sirve de verdad (gfmedia://<id>/p/1) y tiene tamaño
    await page.waitForFunction(() => { const i = document.querySelector('.pr-thumb img'); return i && i.complete && i.naturalWidth === 1920 })
    await page.dblclick('.pr-tile')
    await page.waitForSelector('.monitor.live .sv-pres')
    if (shotDir) await page.screenshot({ path: join(shotDir, 'presentaciones.png') })
    const n = await page.locator('.svc-item').count()
    await page.click('.pr .lib-tools button:has-text("Añadir al servicio")')
    await page.waitForFunction((k) => document.querySelectorAll('.svc-item').length === k + 1, n)
    await page.keyboard.press('c')
    await page.click('.lib-tab:has-text("Canciones")')
  })

  const menu = async (m, item) => {
    await page.click(`.menu-btn:has-text("${m}")`)
    await page.click(`.dropdown .item:has-text("${item}")`)
  }

  await step('orden de estrofas: el campo «Orden al proyectar» repite el coro al proyectar', async () => {
    await page.click('button:has-text("Nueva canción")')
    await page.fill('#se-title', 'Orden de prueba')
    await page.fill('.se-lyrics', '[Verso 1]\nPrimera\n\n[Coro]\nGloria\n\n[Verso 2]\nSegunda')
    await page.waitForFunction(() => document.querySelectorAll('.se-thumbs .thumb').length === 3)
    for (const n of ['Verso 1', 'Coro', 'Verso 2', 'Coro']) await page.click(`.se-order-chips button:has-text("${n}")`)
    assert.equal(await page.inputValue('#se-order'), 'Verso 1, Coro, Verso 2, Coro')
    await page.fill('#se-order', 'Verso 1, Coro, Verso 2, Coro, Final')
    await page.waitForSelector('.se-order-warn:has-text("Final")')
    await page.fill('#se-order', 'Verso 1, Coro, Verso 2, Coro')
    await page.keyboard.press('Control+S')
    await page.waitForSelector('table.grid td:has-text("Orden de prueba")')
    await page.waitForFunction(() => document.querySelectorAll('.thumbs.prep .thumb').length === 4)
    const texts = await page.$$eval('.thumbs.prep .thumb', (els) => els.map((e) => e.textContent))
    assert.match(texts[3], /Gloria/)
  })

  await step('plantillas de texto y diapositiva de texto: crear, usar, añadir al servicio y editar', async () => {
    await menu('Configuración', 'Plantillas de texto')
    await page.fill('#tp-name', 'Anuncios')
    await page.click('.tp-fields .seg button:has-text("Con franja")')
    await page.click('.tp-sw[title="#ffe08a"]')
    await page.check('.tp-fields input[type="checkbox"]')
    await page.waitForSelector('.tp-screen [style*="uppercase"]')
    if (shotDir) await page.screenshot({ path: join(shotDir, 'plantillas.png') })
    await page.click('.dialog button:has-text("Crear plantilla")')
    await page.waitForSelector('.tp-row:has-text("Anuncios")')
    await page.click('.dialog button:has-text("Cerrar")')
    // diapositiva de texto: dos bloques = dos diapositivas, con la plantilla
    const n = await page.locator('.svc-item').count()
    await menu('Insertar', 'Diapositiva de texto')
    await page.fill('#ts-text', 'Bienvenidos a la Iglesia Maranatha\n\nOración el miércoles a las 19:00')
    await page.selectOption('#ts-tpl', { label: 'Anuncios' })
    await page.waitForFunction(() => document.querySelectorAll('.ts-pages button').length === 2)
    await page.waitForSelector('.ts-prev [style*="uppercase"]')
    if (shotDir) await page.screenshot({ path: join(shotDir, 'diapositiva-texto.png') })
    await page.click('.dialog button:has-text("Añadir al servicio")')
    await page.waitForFunction((k) => document.querySelectorAll('.svc-item').length === k + 1, n)
    await page.waitForFunction(() => document.querySelectorAll('.thumbs.prep .thumb').length === 2)
    // editar desde el servicio (lápiz)
    await page.click('.svc-item:has-text("Bienvenidos") button[title="Editar el texto"]')
    await page.waitForSelector('.dialog:has-text("Editar diapositiva de texto")')
    await page.fill('#ts-text', 'Bienvenidos\n\nOración\n\nCena del Señor')
    await page.click('.dialog button:has-text("Guardar")')
    await page.waitForFunction(() => document.querySelectorAll('.thumbs.prep .thumb').length === 3)
    const svc = await page.evaluate(async () => (await window.gf.invoke('services:current')).data)
    const it = svc.items.find((i) => i.kind === 'text')
    assert.equal(it.data.text, 'Bienvenidos\n\nOración\n\nCena del Señor')
    assert.ok(it.data.templateId)
  })

  await step('deshacer / rehacer en el servicio y papelera de canciones', async () => {
    const n = await page.locator('.svc-item').count()
    await page.click('.svc-item:has-text("Bienvenidos")')
    await page.keyboard.press('Delete')
    await page.waitForFunction((k) => document.querySelectorAll('.svc-item').length === k - 1, n)
    await page.keyboard.press('Control+z')
    await page.waitForFunction((k) => document.querySelectorAll('.svc-item').length === k, n)
    await page.waitForSelector('.svc-item:has-text("Bienvenidos")')
    await page.keyboard.press('Control+y')
    await page.waitForFunction((k) => document.querySelectorAll('.svc-item').length === k - 1, n)
    await page.keyboard.press('Control+z')
    await page.waitForFunction((k) => document.querySelectorAll('.svc-item').length === k, n)
    // borrar una canción y recuperarla desde la papelera
    const id = await page.evaluate(async () => {
      const s = (await window.gf.invoke('songs:create', { title: 'Para la papelera', lyrics: 'Hola' })).data
      await window.gf.invoke('songs:remove', s.id)
      return s.id
    })
    await menu('Editar', 'Papelera')
    await page.waitForSelector('.trash-row:has-text("Para la papelera")')
    if (shotDir) await page.screenshot({ path: join(shotDir, 'papelera.png') })
    await page.click('.trash-row:has-text("Para la papelera") button:has-text("Recuperar")')
    await page.waitForFunction(() => !document.querySelector('.trash-row'))
    const back = await page.evaluate(async (i) => (await window.gf.invoke('songs:get', i)).ok, id)
    assert.ok(back)
    await page.click('.dialog button:has-text("Cerrar")')
  })

  await step('exportar el servicio a un archivo e importarlo (todo viaja dentro)', async () => {
    const file = join(dataDir, 'culto.gfservicio')
    await app.evaluate(({ dialog }, f) => {
      dialog.showSaveDialog = async () => ({ canceled: false, filePath: f })
      dialog.showOpenDialog = async () => ({ canceled: false, filePaths: [f] })
    }, file)
    await menu('Archivo', 'Exportar servicio')
    for (let i = 0; i < 50 && !existsSync(file); i++) await page.waitForTimeout(100)
    const exp = JSON.parse(readFileSync(file, 'utf8'))
    assert.equal(exp.format, 'godsfam-servicio')
    assert.ok(exp.songs.length >= 2 && exp.templates.length === 1)
    // importar sin cambiar el servicio que está abierto en pantalla
    const r = await page.evaluate(async () => {
      const cur = (await window.gf.invoke('services:current')).data
      const res = (await window.gf.invoke('services:import')).data
      await window.gf.invoke('settings:update', { service: { currentServiceId: cur.id } })
      return { name: res.service.name, items: res.service.items.length, before: cur.items.length }
    })
    assert.match(r.name, /\(importado\)$/)
    assert.equal(r.items, r.before)
  })

  await step('modo emergencia (F9 / botón) y mensaje de emergencia', async () => {
    await page.click('.svc-item >> nth=0')
    await page.keyboard.press('Enter')
    await page.click('.sos-main')
    let st = await page.evaluate(async () => (await window.gf.invoke('output:get')).data)
    assert.equal(st.mode, 'black')
    assert.ok(st.presentation, 'lo que estaba en directo se conserva para volver')
    await page.keyboard.press('b')
    st = await page.evaluate(async () => (await window.gf.invoke('output:get')).data)
    assert.equal(st.mode, 'show')
    await page.keyboard.press('F9')
    st = await page.evaluate(async () => (await window.gf.invoke('output:get')).data)
    assert.equal(st.mode, 'black')
    await page.keyboard.press('Shift+F9')
    await page.waitForSelector('.monitor.live :text("Volvemos en un momento")')
    if (shotDir) await page.screenshot({ path: join(shotDir, 'emergencia.png') })
    st = await page.evaluate(async () => (await window.gf.invoke('output:get')).data)
    assert.equal(st.presentation.title, 'Mensaje de emergencia')
    await page.keyboard.press('c')
  })

  await step('External Projection: se enciende en su ventana y la página del directo recibe sola lo proyectado', async () => {
    const port = 20000 + Math.floor(Math.random() * 20000)
    await page.evaluate(async (p) => window.gf.invoke('settings:update', { external: { port: p } }), port)
    await page.click('.toolbar .tb-external')
    await page.waitForSelector('.ex-dialog .exd-preview')
    await page.click('.exd-on input')
    await page.waitForSelector('.exd-state:has-text("Encendida")')
    if (shotDir) await page.screenshot({ path: join(shotDir, 'external.png') })
    await page.click('.ex-dialog .dialog-foot button:has-text("Cerrar")')
    assert.match(await externalGet(port, '/'), /<div id="root">/)
    await page.click('.svc-item >> nth=0')
    await page.keyboard.press('Enter')
    let st = await page.evaluate(async () => (await window.gf.invoke('output:get')).data)
    if (st.mode !== 'show') await page.keyboard.press(st.mode === 'black' ? 'b' : 'c')
    st = await page.evaluate(async () => (await window.gf.invoke('output:get')).data)
    assert.equal(st.mode, 'show', 'proyectando: ' + st.presentation?.style)
    await page.waitForTimeout(300)
    const on = await externalGet(port, '/api/events')
    assert.match(on, /"slide":\{"kind":"(song|bible|text)"/)
    // con marco a su gusto (borde, esquinas redondeadas y separación) para la captura
    await page.evaluate(async () => window.gf.invoke('settings:update', { external: { frame: 'box', frameRadius: 24, margin: 40 } }))
    await page.waitForTimeout(200)
    // la página tal como la ve OBS (ventana aparte con su propia sesión, sin el bloqueo de Internet del programa)
    const png = await app.evaluate(async ({ BrowserWindow }, url) => {
      const w = new BrowserWindow({ show: false, width: 1920, height: 1080, transparent: true, frame: false, webPreferences: { offscreen: true, partition: 'gf-external-test' } })
      await w.loadURL(url)
      await new Promise((r) => setTimeout(r, 1200))
      const img = await w.webContents.capturePage()
      w.destroy()
      return img.toPNG().toString('base64')
    }, `http://127.0.0.1:${port}/`)
    assert.ok(png.length > 1000)
    if (shotDir) writeFileSync(join(shotDir, 'external-page.png'), Buffer.from(png, 'base64'))
    await page.keyboard.press('c')
    await page.waitForTimeout(300)
    assert.match(await externalGet(port, '/api/events'), /"slide":null/)
    await page.evaluate(async () => window.gf.invoke('settings:update', { external: { enabled: false } }))
  })

  await step('barra: sin botón de ensayo (quitado a petición del usuario) y con «Media»', async () => {
    assert.equal(await page.locator('.toolbar .tb-rehearse').count(), 0)
    assert.equal(await page.locator('.toolbar .tb-media').count(), 1)
  })

  await step('buscar en todo (Ctrl+Espacio): canciones y Biblia; Intro lo lleva a Preparado', async () => {
    await page.click('.panel-head.live')
    await page.keyboard.press('Control+Space')
    await page.waitForSelector('.us input')
    await page.keyboard.type('cuan grande')
    await page.waitForSelector('.us-hit:has-text("Cuán Grande Es Él")')
    await page.fill('.us input', 'Juan 3:16')
    await page.waitForSelector('.us-group .us-gh:has-text("Biblia")')
    if (shotDir) await page.screenshot({ path: join(shotDir, 'buscar-todo.png') })
    await page.keyboard.press('Enter')
    await page.waitForFunction(() => !document.querySelector('.us'))
    await page.waitForSelector('.panel-head:not(.live) .sub:has-text("Juan 3:16")')
  })

  await step('perfiles de pantalla: guardar la configuración actual y volver a usarla', async () => {
    await menu('Configuración', 'Pantallas y salidas')
    await page.fill('#prof-name', 'Culto del domingo')
    await page.click('.profiles button:has-text("Guardar la configuración actual")')
    await page.waitForSelector('.prof-row:has-text("Culto del domingo")')
    await page.click('.prof-row button:has-text("Usar")')
    const s = await page.evaluate(async () => (await window.gf.invoke('settings:get')).data)
    assert.equal(s.displayProfiles[0].name, 'Culto del domingo')
    await page.click('.dialog button:has-text("Cerrar")')
  })

  await step('menús desplegables', async () => {
    await page.click('.menu-btn:has-text("Archivo")')
    await page.waitForSelector('.dropdown .item:has-text("Nuevo servicio")')
    assert.ok(!(await page.isDisabled('.dropdown .item:has-text("Exportar servicio")')))
    if (shotDir) await page.screenshot({ path: join(shotDir, 'menu.png') })
    await page.keyboard.press('Escape')
  })

  if (shotDir) {
    await page.click('table.grid td:has-text("Cuán Grande Es Él")')
    await page.click('.svc-item >> nth=1')
    await page.screenshot({ path: join(shotDir, 'main.png') })
  }

  await step('doble clic proyecta al momento (canción sin preparar antes y elemento del servicio)', async () => {
    const liveTitle = () => page.evaluate(() => document.querySelector('.panel-head.live .sub')?.textContent ?? '')
    await page.click('.lib-tab:has-text("Canciones")')
    await page.fill('.search input', '')
    // se deja otra cosa en Preparado y se hace UN doble clic en la canción: sale en pantalla directamente
    // (un elemento con diapositivas: «Otra canción» no tiene letra)
    const other = '.svc-item:has-text("Juan 3:16-17")'
    await page.click(other)
    await page.dblclick('table.grid tr.r:has-text("Cuán Grande Es Él")')
    await page.waitForFunction(() => document.querySelector('.panel-head.live .sub')?.textContent === 'Cuán Grande Es Él')
    // doble clic en un elemento del servicio: también directo
    // (lo que sale en directo es lo mismo que hay en Preparado al seleccionarlo)
    await page.dblclick(other, { position: { x: 30, y: 12 } })
    const itemTitle = (await page.textContent(other)).trim()
    await page.waitForFunction(() => { const l = document.querySelector('.panel-head.live .sub')?.textContent; return l && l !== 'Cuán Grande Es Él' }, null, { timeout: 8000 }).catch(async (e) => {
      throw new Error(`${e.message} · elemento «${itemTitle}» · Preparado «${await page.textContent('.panel-head.prep .sub')}» · En directo «${await liveTitle()}»`)
    })
    assert.notEqual(await liveTitle(), 'Cuán Grande Es Él')
  })

  await step('Biblia: en el nombre del libro no se puede escribir un libro que no existe', async () => {
    await page.click('.lib-tab:has-text("Biblia")')
    await page.click('input.bible-ref')
    await page.fill('input.bible-ref', '')
    await page.keyboard.type('jh')
    const v = await page.inputValue('input.bible-ref')
    assert.ok(!/jh/i.test(v), `quedó «${v}»`)
    await page.fill('input.bible-ref', '')
    await page.keyboard.press('Escape')
  })

  await step('atajos de teclado: se pueden desactivar (todos o solo los de una tecla)', async () => {
    const black = async () => ((await page.getAttribute('.toolbar .tb-btn:has-text("Negro")', 'class')) ?? '').includes('active')
    const setKeys = async (v) => {
      // por el botón de la barra (con los atajos desactivados, Ctrl+, ya no la abre)
      await page.click('.toolbar .tb-btn[title^="Configuración"]')
      await page.waitForSelector('#set-keys')
      await page.selectOption('#set-keys', v)
      await page.waitForFunction(async (v) => (await window.gf.invoke('settings:get')).data.ui.keys === v, v)
      await page.keyboard.press('Escape')
      await page.waitForSelector('#set-keys', { state: 'detached' })
    }
    // «solo los de Ctrl»: la B no pone negro, pero Ctrl+K sí abre Check
    await setKeys('ctrl')
    await page.click('.panel-head.live')
    await page.keyboard.press('b')
    await new Promise((r) => setTimeout(r, 300))
    assert.equal(await black(), false)
    await page.keyboard.press('Control+k')
    await page.waitForSelector('.ck-hero')
    await page.keyboard.press('Escape')
    await page.waitForSelector('.ck-hero', { state: 'detached' })
    // desactivados: tampoco Ctrl+K
    await setKeys('none')
    await page.click('.panel-head.live')
    await page.keyboard.press('Control+k')
    await new Promise((r) => setTimeout(r, 400))
    assert.equal(await page.locator('.ck-hero').count(), 0)
    await setKeys('all')
  })

  await step('Check: ocultar un aviso para siempre y volver a mostrarlo', async () => {
    await page.click('.tb-check')
    await page.waitForSelector('.ck-row:has-text("Otra canción")', { timeout: 60000 })
    await page.click('.ck-row:has-text("Otra canción") .ck-hide')
    await page.waitForSelector('.ck-hrow:has-text("Otra canción")')
    assert.equal(await page.locator('.ck-row:has-text("Otra canción")').count(), 0)
    const saved = await page.evaluate(async () => (await window.gf.invoke('settings:get')).data.check.hidden)
    assert.ok(saved.some((k) => k.includes('Otra canción')))
    await page.click('.ck-hrow:has-text("Otra canción") button')
    await page.waitForSelector('.ck-row:has-text("Otra canción")')
    await page.click('.dialog button:has-text("Cerrar")')
  })

  await step('GOD\'S FAM MEDIA: la galería se abre aislada, crea un fondo fijo en el color elegido y llega a Fondos', async () => {
    const winP = app.waitForEvent('window')
    await page.click('.tb-media')
    const shop = await winP
    const shopErrors = []
    shop.on('pageerror', (e) => shopErrors.push(e.message))
    await shop.waitForSelector('.card', { timeout: 20000 })
    // sin acceso a GOD'S FAM ni a Internet: solo su API cerrada
    const iso = await shop.evaluate(async () => ({ gf: typeof window.gf, shop: Object.keys(window.gfShop).join(','), net: await fetch('https://example.com').then(() => 'salió', () => 'bloqueado') }))
    assert.deepEqual(iso, { gf: 'undefined', shop: 'info,check,save,saveCopy,verses,onUpdated', net: 'bloqueado' })
    await shop.click('.tabs button:has-text("Fondos fijos")')
    await shop.click('.card:has-text("Cielo sereno")')
    await shop.click('.sw:has-text("Atardecer")')
    await shop.click('#d-q button:has-text("720p")')
    assert.match(await shop.textContent('#d-download'), /Descargar en atardecer · 720p/)
    await shop.click('#d-download')
    await page.waitForSelector('.toast:has-text("Cielo sereno · Atardecer")', { timeout: 30000 })
    const bg = await page.evaluate(async () => (await window.gf.invoke('media:list', 'image', 'backgrounds')).data.map((m) => m.name))
    assert.ok(bg.includes('Cielo sereno · Atardecer'), JSON.stringify(bg))
    assert.deepEqual(shopErrors, [])
    await shop.close()
  })

  await step('carpetas en Fondos: crear, arrastrar dentro, abrir, sacar y borrar sin perder el archivo', async () => {
    await page.click('.lib-tab:has-text("Fondos")')
    const tile = '.mgrid .bgtile[data-media-tile]:has-text("Cielo sereno")'
    await page.waitForSelector(tile)
    await page.click('.mf-new')
    await page.fill('.mf-tile .nm-edit', 'Navidad')
    await page.press('.mf-tile .nm-edit', 'Enter')
    await page.waitForSelector('.mf-tile .nm:has-text("Navidad")')
    await page.dragAndDrop(tile, '.mf-tile')
    await page.waitForFunction(() => document.querySelector('.mf-tile .mf-n')?.textContent === '1')
    assert.equal(await page.locator(tile).count(), 0)
    await page.click('.mf-tile')
    await page.waitForSelector('.mf-bar:has-text("Navidad")')
    await page.waitForSelector(tile)
    if (shotDir) await page.screenshot({ path: join(shotDir, 'carpetas.png') })
    // arrastrar a la barra de arriba lo saca de la carpeta
    await page.dragAndDrop(tile, '.mf-bar')
    await page.waitForSelector('.empty:has-text("Carpeta vacía")')
    await page.click('.mf-bar button')
    await page.waitForSelector(tile)
    page.once('dialog', (d) => d.accept())
    await page.click('.mf-tile', { button: 'right' })
    await page.click('.ctxmenu button:has-text("Borrar carpeta")')
    await page.waitForFunction(() => !document.querySelector('.mf-tile'))
    const left = await page.evaluate(async () => (await window.gf.invoke('media:folders', 'backgrounds')).data.length)
    assert.equal(left, 0)
    await page.waitForSelector(tile)
  })

  await step('sin errores de JavaScript en la interfaz', async () => assert.deepEqual(errors, []))

  await app.close()

  await step('tras reiniciar, todo sigue guardado y se instala una Biblia .gfb dejada en la carpeta', async () => {
    const tmp = join(dataDir, 'otra.ewb')
    writeFakeEwb(tmp, 'Otra Biblia', 'OTB', [{ number: 43, name: 'Juan', abbrev: 'Jn', alt: 'Jua', chapters: [['Uno.']] }])
    writeFileSync(join(dataDir, 'bibles', 'OTB.gfb'), encodeGfb(parseEwb(tmp)))
    ;({ app, page } = await launch())
    assert.ok(existsSync(join(dataDir, 'bibles', 'instaladas', 'OTB.gfb')))
    await page.click('.lib-tab:has-text("Biblia")')
    await page.waitForSelector('.bible-tabs .btab:has-text("OTB")')
    // las pestañas se ordenan arrastrándolas y el orden se guarda
    const firstTab = async () => (await page.textContent('.bible-tabs .btab >> nth=0')).trim()
    const before = await firstTab()
    await page.dragAndDrop('.bible-tabs .btab >> nth=1', '.bible-tabs .btab >> nth=0')
    await page.waitForFunction((b) => document.querySelector('.bible-tabs .btab')?.textContent?.trim() !== b, before)
    assert.notEqual(await firstTab(), before)
    // clic derecho → ocultar (no se borra) y el engranaje la vuelve a mostrar
    await page.click('.bible-tabs .btab:has-text("OTB")', { button: 'right' })
    await page.click('.ctxmenu button:has-text("Ocultar OTB")')
    await page.waitForFunction(() => ![...document.querySelectorAll('.bible-tabs .btab')].some((b) => b.textContent.includes('OTB')))
    await page.click('.bible-gear')
    await page.click('.ctxmenu button:has-text("Mostrar OTB")')
    await page.waitForSelector('.bible-tabs .btab:has-text("OTB")')
    // el engranaje activa la columna de capítulos
    await page.click('.bible-gear')
    await page.click('.ctxmenu button:has-text("Mostrar los capítulos")')
    await page.waitForSelector('.bcol.chapters .ch')
    if (shotDir) await page.screenshot({ path: join(shotDir, 'bible-caps.png') })
    await page.click('.lib-tab:has-text("Canciones")')
    // 2 canciones, el pasaje bíblico, los 2 de INSIGHT, el vídeo, la cámara, el temporizador, la diapositiva de texto y (en Windows) la presentación
    await page.waitForFunction((n) => document.querySelectorAll('.svc-item').length === n, process.platform === 'win32' ? 10 : 9)
    if (process.platform === 'win32') {
      // la presentación del servicio vuelve a cargarse tras reiniciar
      await page.click('.svc-item:has-text("anuncios")')
      await page.waitForFunction(() => document.querySelectorAll('.thumbs.prep .thumb').length === 2)
    }
    assert.equal(await page.textContent('.svc-item .nm div'), 'Otra canción')
    // el pasaje bíblico del servicio se vuelve a cargar en Preparado
    await page.click('.svc-item:has-text("Juan 3:16-17")')
    await page.waitForFunction(() => document.querySelectorAll('.thumbs.prep .thumb').length === 2)
    await page.waitForSelector('table.grid td:has-text("Cuán Grande Es Él")')
    assert.doesNotMatch([...await page.$$eval('.statusbar .st', (l) => l.map((e) => e.getAttribute('aria-label')))].join(' '), /sin asignar/)
  })

  await step('asistente «¿Qué canciones tenemos para hoy?»: elegir, ordenar, sin duplicados, confirmar; «No volver a mostrar» y reactivar', async () => {
    await page.evaluate(async () => {
      for (const t of ['Alabanza uno', 'Alabanza dos']) await window.gf.invoke('songs:create', { title: t, lyrics: 'Letra' })
    })
    // nueva sesión del programa: vuelve a preguntar (en esta prueba se abrió al reiniciar)
    await page.waitForSelector('.sas')
    await page.click('.sas button:has-text("Elegir canciones")')
    await page.fill('.sas-search input', 'Otra')
    // las que ya están en el servicio no se pueden elegir otra vez
    await page.waitForSelector('.sas-song:has-text("Otra canción")')
    assert.ok(await page.isDisabled('.sas-song:has-text("Otra canción")'))
    await page.fill('.sas-search input', 'Alabanza')
    await page.click('.sas-song:has-text("Alabanza uno")')
    await page.click('.sas-song:has-text("Alabanza dos")')
    await page.click('.sas-picked li >> nth=1 >> button[title="Subir"]')
    const n = await page.locator('.svc-item').count()
    await page.check('.sas-never input')
    await page.click('.sas button:has-text("Añadir al servicio")')
    await page.waitForSelector('.sas-final')
    // aún no ha cambiado nada: hace falta confirmar
    assert.equal(await page.locator('.svc-item').count(), n)
    await page.click('.sas button:has-text("Sí, añadir")')
    await page.waitForFunction((k) => document.querySelectorAll('.svc-item').length === k + 2, n)
    const names = await page.locator('.svc-item .nm div').allTextContents()
    assert.deepEqual(names.slice(-2), ['Alabanza dos', 'Alabanza uno'])
    await page.waitForSelector('.sas', { state: 'detached' })
    await page.waitForFunction(async () => (await window.gf.invoke('settings:get')).data.assistant.songsOnStartup === false)
    // se vuelve a activar desde Ajustes → Comprobación
    await page.keyboard.press('Control+,')
    await page.click('.tabs-h button:has-text("Comprobación")')
    await page.click('#set-assistant')
    await page.waitForFunction(async () => (await window.gf.invoke('settings:get')).data.assistant.songsOnStartup === true)
    await page.keyboard.press('Escape')
    await app.close()
    app = null
  })
} catch (e) {
  console.error(e)
  process.exitCode = 1
  if (process.env.GITHUB_ACTIONS && !results.some((x) => x[0] === '✘')) console.log(`::error title=e2e (arranque)::${String(e?.message ?? e).split('\n').slice(0, 6).join(' | ')}`)
} finally {
  if (app) await app.close().catch(() => {})
  if (process.env.GITHUB_ACTIONS) console.log(`::notice title=e2e::${results.filter((x) => x[0] === '✔').length} pasos bien, ${results.filter((x) => x[0] === '✘').length} mal`)
  for (const [s, n, m] of results) console.log(`${s} ${n}${m ? ' — ' + m : ''}`)
  rmSync(dataDir, { recursive: true, force: true })
}
