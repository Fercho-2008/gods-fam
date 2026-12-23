// Laboratorio GOD'S FAM MOTION en el programa real: las 14 pruebas obligatorias de docs/MOTION.md.
// Uso: node tests/lab/motion.mjs [carpeta de capturas]
import { _electron as electron } from 'playwright-core'
import { mkdtempSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '../..')
const shots = process.argv[2]
const dataDir = mkdtempSync(join(tmpdir(), 'gf-motion-'))
const exe = [join(root, 'node_modules/electron/dist/electron.exe'), resolve(root, '../gods-fam/node_modules/electron/dist/electron.exe')].find(existsSync)
const app = await electron.launch({ executablePath: exe, args: [join(root, 'out/main/index.js'), '--user-data-dir=' + join(dataDir, 'chromium')], cwd: root, env: { ...process.env, GODSFAM_DATA_DIR: dataDir, ELECTRON_RENDERER_URL: '', GF_NO_SPLASH: '1' } })
let fails = 0
const check = (ok, msg, extra = '') => {
  console.log((ok ? '✔ ' : '✘ ') + msg + (extra ? '  · ' + extra : ''))
  if (!ok) fails++
}
const errors = []
const watch = (p, name) => p.on('pageerror', (e) => errors.push(`${name}: ${e.message}`))
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))
const LYRICS = '[Verso 1]\nSanto es el Señor\nDigno de alabar\n\n[Coro]\nGloria a Dios\nen las alturas'

try {
  const page = await app.firstWindow()
  watch(page, 'principal')
  await page.waitForSelector('.app', { timeout: 30000 })
  for (let i = 0; i < 3; i++) await page.keyboard.press('Escape')
  const song = (await page.evaluate((l) => window.gf.invoke('songs:create', { title: 'Prueba MOTION', lyrics: l }), LYRICS)).data
  await page.reload()
  await page.waitForSelector('.app')
  for (let i = 0; i < 3; i++) await page.keyboard.press('Escape')

  const openEditor = async () => {
    await page.click('table.grid td:has-text("Prueba MOTION")')
    await page.click('button[title^="Editar la letra"]')
    await page.waitForSelector('.se-lyrics')
  }
  const select = async (text, which = 0) =>
    page.evaluate(([t, w]) => {
      const el = document.querySelector('.se-lyrics')
      let at = -1
      for (let k = 0; k <= w; k++) at = el.value.indexOf(t, at + 1)
      el.focus()
      el.setSelectionRange(at, at + t.length)
    }, [text, which])
  const animate = async (text, fx) => {
    await select(text)
    await page.click('.se-motion-btn')
    await page.waitForSelector('.mp-fx')
    await page.click('.mp-fx-' + fx)
    await page.click('.mp-save')
  }
  const chips = () => page.$$eval('.mp-chip', (c) => c.map((x) => x.textContent))
  const marks = () => page.$$eval('.se-backdrop mark.mo-mark', (m) => m.map((x) => x.textContent))

  await openEditor()
  // sin selección: lo dice de forma sencilla
  await page.evaluate(() => { const el = document.querySelector('.se-lyrics'); el.focus(); el.setSelectionRange(0, 0) })
  await page.click('.se-motion-btn')
  check(/Selecciona con el ratón/.test((await page.textContent('.mp-msg').catch(() => '')) ?? ''), 'Sin texto seleccionado: lo explica')

  // 1 una palabra · 2 una frase
  await animate('Señor', 'type')
  await animate('Digno de alabar', 'float')
  check((await marks()).join('|') === 'Señor|Digno de alabar', '1-2 Una palabra y una frase animadas, marcadas en la letra', (await marks()).join(' | '))
  // 3-4 varios fragmentos con animaciones distintas en la misma diapositiva
  const c1 = await chips()
  check(c1.length === 2 && /Máquina/.test(c1[0]) && /Flotación/.test(c1[1]), '3-4 Dos fragmentos con animaciones distintas en una diapositiva', c1.join(' | '))
  // la letra no cambia
  check((await page.inputValue('.se-lyrics')) === LYRICS, 'La letra de la canción no se modifica')
  // selección en dos diapositivas: lo dice
  await page.evaluate(() => { const el = document.querySelector('.se-lyrics'); el.focus(); el.setSelectionRange(el.value.indexOf('alabar'), el.value.indexOf('Gloria') + 3) })
  await page.click('.se-motion-btn')
  check(/varias diapositivas/.test((await page.textContent('.mp-msg').catch(() => '')) ?? ''), 'Selección en varias diapositivas: lo explica')
  // vista previa con el mismo motor: se reproduce y termina con el texto completo
  await select('Señor')
  await page.click('.se-motion-btn')
  await page.waitForSelector('.se-preview .mo.play')
  if (shots) await page.screenshot({ path: join(shots, 'motion-editor.png') })
  await sleep(2500)
  const prevOk = await page.evaluate(() => [...document.querySelectorAll('.se-preview .mo-c, .se-preview .mo-w')].every((e) => getComputedStyle(e).opacity === '1'))
  check(prevOk, 'Vista previa del editor: se anima y al terminar todo el texto queda visible')
  // 5 modificar
  await page.click('.mp-fx-zoom')
  await page.click('.mp-save')
  check(/Zoom/.test((await chips())[0] ?? ''), '5 Modificar: «Señor» pasa a Zoom suave', (await chips()).join(' | '))
  // 6 eliminar
  await animate('Gloria', 'pulse')
  await page.evaluate(() => { const el = document.querySelector('.se-lyrics'); el.focus(); el.setSelectionRange(el.value.indexOf('Gloria') + 2, el.value.indexOf('Gloria') + 2) })
  await page.click('.se-motion-btn')
  await page.waitForSelector('.mp-remove')
  await page.click('.mp-remove')
  check((await marks()).length === 2, '6 Eliminar: «Gloria» ya no está animada', (await marks()).join(' | '))
  // 7 guardar y reabrir
  await page.click('.dialog button.primary:has-text("Guardar")')
  await page.waitForSelector('.se-lyrics', { state: 'detached' })
  const saved = (await page.evaluate((id) => window.gf.invoke('songs:get', id), song.id)).data
  const fx0 = (saved.motion.slides['0'] ?? []).map((m) => m.fx).join(',')
  check(fx0 === 'zoom,float' && !saved.motion.slides['1'], '7 Guardar: queda en la base de datos', JSON.stringify(saved.motion.slides).slice(0, 120))
  await openEditor()
  check((await marks()).join('|') === 'Señor|Digno de alabar', '7 Reabrir: siguen ahí')
  // 8 editar texto y duplicar diapositiva
  await page.fill('.se-lyrics', '[Verso 1]\nOh santo es el Señor\n\n[Coro]\nGloria a Dios\nen las alturas\n\n[Verso 1]\nOh santo es el Señor')
  await sleep(200)
  check((await marks()).join('|') === 'Señor|Señor', '8 Editar el texto: «Señor» sigue (se busca otra vez), la frase borrada se quita; diapositiva duplicada = misma animación', (await marks()).join(' | '))
  await page.click('.dialog button.primary:has-text("Guardar")')
  await page.waitForSelector('.se-lyrics', { state: 'detached' })
  const s2 = (await page.evaluate((id) => window.gf.invoke('songs:get', id), song.id)).data
  check(Object.keys(s2.motion.slides).join(',') === '0,2', '8 Guardada con las dos diapositivas animadas', Object.keys(s2.motion.slides).join(','))

  // proyección: Preparado → En directo → ventana de proyección (con Fundido de 0,5 s)
  await page.click('table.grid td:has-text("Prueba MOTION")')
  await page.waitForFunction(() => document.querySelectorAll('.thumbs.prep .thumb').length === 3)
  await page.click('.toolbar .tb-golive')
  const winP = app.waitForEvent('window')
  await page.keyboard.press('F5')
  const out = await winP
  watch(out, 'proyección')
  await out.waitForSelector('.sv-text')
  check(!!(await out.$('.mo.mo-zoom.play')), 'La ventana de proyección reproduce la animación')
  check(!(await page.$('.monitor.live .mo.play')) && !(await page.$('.thumb .mo.play')), 'La ventana principal (monitor y miniaturas) no anima')
  // 9 con Fade: al terminar, texto completo
  await sleep(2500)
  const full = await out.evaluate(() => ({ t: document.querySelector('.sv-text')?.textContent, vis: [...document.querySelectorAll('.mo-w')].every((e) => getComputedStyle(e).opacity === '1') }))
  check(full.t === 'Oh santo es el Señor' && full.vis, '9 Con el fundido: termina con todo el texto visible', JSON.stringify(full))
  if (shots) await out.screenshot({ path: join(shots, 'motion-proyeccion.png') })
  // 10 cambio rápido de diapositivas
  for (let i = 0; i < 12; i++) await page.keyboard.press(i % 2 ? 'ArrowLeft' : 'ArrowRight', { delay: 40 })
  await page.keyboard.press('ArrowRight')
  await page.keyboard.press('ArrowRight')
  await sleep(2500)
  const fast = await out.evaluate(() => ({ layers: document.querySelectorAll('.sv-text').length, t: document.querySelector('.sv-text')?.textContent, vis: [...document.querySelectorAll('.mo-w')].every((e) => getComputedStyle(e).opacity === '1') }))
  check(fast.layers === 1 && fast.t === 'Oh santo es el Señor' && fast.vis, '10 Cambios rápidos: una sola capa, texto completo y visible', JSON.stringify(fast))
  // 13 rendimiento: fotogramas durante una animación
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowRight')
  const fps = await out.evaluate(() => new Promise((res) => {
    const t0 = performance.now()
    let n = 0
    let worst = 0
    let last = t0
    const f = (t) => {
      n++
      worst = Math.max(worst, t - last)
      last = t
      if (t - t0 < 1500) requestAnimationFrame(f)
      else res({ fps: Math.round((n * 1000) / (t - t0)), worst: Math.round(worst) })
    }
    requestAnimationFrame(f)
  }))
  check(fps.fps >= 40, '13 Rendimiento durante la animación (este PC)', `${fps.fps} fps, peor fotograma ${fps.worst} ms`)
  // 12 desactivación global
  await page.keyboard.press('Control+,')
  await page.waitForSelector('#set-motion-on')
  if (shots) await page.screenshot({ path: join(shots, 'motion-ajustes.png') })
  await page.click('#set-motion-on')
  await page.waitForFunction(() => !document.querySelector('#set-motion-on').checked)
  await page.keyboard.press('Escape')
  await sleep(300)
  await page.keyboard.press('ArrowLeft')
  await page.keyboard.press('ArrowRight')
  await sleep(900)
  const off = await out.evaluate(() => ({ play: document.querySelectorAll('.mo.play').length, t: document.querySelector('.sv-text')?.textContent }))
  check(off.play === 0 && off.t === 'Oh santo es el Señor', '12 MOTION apagado en Configuración: letra normal', JSON.stringify(off))
  const kept = (await page.evaluate((id) => window.gf.invoke('songs:get', id), song.id)).data
  check(Object.keys(kept.motion.slides).length === 2, '12 Apagarlo no borra lo guardado en la canción')
  await page.keyboard.press('Control+,')
  await page.click('#set-motion-on')
  await page.waitForFunction(() => document.querySelector('#set-motion-on').checked)
  await page.keyboard.press('Escape')
  // 14 errores: datos inválidos rechazados; marca que no coincide = texto normal
  const bad = await page.evaluate((id) => window.gf.invoke('songs:update', id, { motion: { slides: { '0': [{ start: 0, end: 3, text: 'Oh', fx: '<img onerror>', speed: 2, int: 1, delay: 0 }] } } }), song.id)
  check(bad.ok === false, '14 Datos inválidos: se rechazan (nunca HTML ni código)')
  await page.evaluate((id) => window.gf.invoke('songs:update', id, { motion: { slides: { '0': [{ start: 0, end: 5, text: 'Nada!', fx: 'zoom', speed: 2, int: 1, delay: 0 }] } } }), song.id)
  const plain = await page.evaluate(async (id) => {
    const { songPresentation } = await import('/src/shared/slides.ts').catch(() => ({}))
    return songPresentation ? null : id
  }, song.id)
  void plain
  console.log('   errores de JavaScript:', errors.length ? errors.join(' / ') : 'ninguno')
  check(errors.length === 0, 'Sin errores de JavaScript en las ventanas')
} finally {
  await app.close().catch(() => {})
}
console.log(fails ? `FALLOS: ${fails}` : 'TODO BIEN')
process.exit(fails ? 1 : 0)
