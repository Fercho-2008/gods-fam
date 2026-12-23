// Laboratorio: conversación del modo avanzado (pieza 2). Escribe frases libres en el chat de SION y comprueba
// que el cerebro las convierte en órdenes de GOD'S FAM (o responde de usted).
// Uso: node tests/lab/conversacion.mjs [carpeta de capturas]
import { _electron as electron } from 'playwright-core'
import { mkdtempSync, existsSync, readFileSync, mkdirSync, cpSync, linkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '../..')
const shots = process.argv[2]
const pruebas = 'C:\\Users\\82sev\\Desktop\\APP\\sion-cerebro-prueba'
const dataDir = mkdtempSync(join(tmpdir(), 'gf-conv-'))
const brainDir = join(dataDir, 'sion', 'brain')
mkdirSync(brainDir, { recursive: true })
cpSync(join(pruebas, 'llama'), join(brainDir, 'b13661'), { recursive: true })
linkSync(join(pruebas, 'modelos', 'Qwen3-1.7B-Q8_0.gguf'), join(brainDir, 'Qwen3-1.7B-Q8_0.gguf'))

const exe = [join(root, 'node_modules/electron/dist/electron.exe'), resolve(root, '../gods-fam/node_modules/electron/dist/electron.exe')].find(existsSync)
const app = await electron.launch({ executablePath: exe, args: [join(root, 'out/main/index.js'), '--user-data-dir=' + join(dataDir, 'chromium')], cwd: root, env: { ...process.env, GODSFAM_DATA_DIR: dataDir, ELECTRON_RENDERER_URL: '', GF_NO_SPLASH: '1' } })
let fails = 0
const check = (ok, msg) => { console.log((ok ? '✔ ' : '✘ ') + msg); if (!ok) fails++ }
const inv = async (page, ch, ...a) => { const r = await page.evaluate(([c, args]) => window.gf.invoke(c, ...args), [ch, a]); if (!r?.ok) throw new Error(r?.error ?? 'sin respuesta'); return r.data }

try {
  const page = await app.firstWindow()
  await page.waitForSelector('.app', { timeout: 30000 })
  page.on('pageerror', (e) => console.log('   [error]', String(e).slice(0, 400)))
  page.on('console', (m) => (m.type() === 'error' || /SION|sion|cerebro/i.test(m.text())) && console.log('   [consola]', m.text().slice(0, 300)))
  for (let i = 0; i < 3; i++) await page.keyboard.press('Escape')
  for (const title of ['Sublime gracia', 'Cuán grande es Él', 'Santo por siempre']) await inv(page, 'songs:create', { title, lyrics: 'Primera estrofa\n\nSegunda estrofa' })
  await page.click('.tb-sion-set')
  await page.click('.sion-switch input')
  await page.waitForFunction(() => document.querySelector('.sion-switch input')?.checked, null, { timeout: 10000 })
  await page.click('.sion-brain input[type=checkbox]')
  await page.waitForFunction(() => document.querySelector('.sion-brain input[type=checkbox]')?.checked, null, { timeout: 10000 })
  await page.waitForSelector('.sion-chat input', { timeout: 15000 }).catch(async (e) => { await page.screenshot({ path: join(shots ?? tmpdir(), 'conv-fallo.png') }); console.log(await page.locator('.sion-brain').innerText().catch(() => 'sin apartado')); throw e })

  // como el usuario: abre el chat, el cerebro se prepara solo mientras piensa qué decir
  await page.waitForSelector('.b-ready', { timeout: 60000 })
  await page.waitForTimeout(22000)

  const ask = async (q) => {
    const n = await page.locator('.sion-msg.m-assistant:not(.m-wait)').count()
    const t0 = Date.now()
    await page.fill('.sion-chat input', q)
    await page.keyboard.press('Enter')
    await page.waitForFunction((k) => document.querySelectorAll('.sion-msg.m-assistant:not(.m-wait)').length > k, n, { timeout: 60000 }).catch(async (e) => { await page.screenshot({ path: join(shots ?? tmpdir(), 'conv-fallo.png') }); console.log('   chat:', await page.locator('.sion-chat-log').innerText().catch(() => 'sin chat')); throw e })
    const last = page.locator('.sion-msg.m-assistant:not(.m-wait)').last()
    const text = (await last.innerText()).replace(/\s+/g, ' ')
    console.log(`   «${q}» → ${text} (${((Date.now() - t0) / 1000).toFixed(1)} s)`)
    await page.waitForFunction(() => !document.querySelector('.sion-msg.m-wait') && !/Procesando|Ejecutando|Respondiendo/.test(document.querySelector('.sion-state')?.textContent ?? ''), null, { timeout: 60000 })
    return text
  }

  if (process.env.GF_ESFERA) {
    // capturas de la esfera pensando (color de «pensando») y respondiendo
    await page.fill('.sion-chat input', '¿Me cuenta algo bonito de la Biblia?')
    await page.keyboard.press('Enter')
    await page.waitForTimeout(1500)
    await page.screenshot({ path: join(shots, 'esfera-pensando.png') })
    await page.waitForFunction(() => document.querySelector('.sion-state')?.textContent === 'Respondiendo', null, { timeout: 60000 }).catch(() => {})
    await page.waitForTimeout(300)
    await page.screenshot({ path: join(shots, 'esfera-hablando.png') })
    for (const [name, file] of [['SHALOM', 'shalom'], ['EDÉN', 'eden']]) {
      await page.waitForFunction(() => !/Procesando|Ejecutando|Respondiendo/.test(document.querySelector('.sion-state')?.textContent ?? ''), null, { timeout: 90000 }).catch(() => {})
      if (process.env.GF_SOLO && process.env.GF_SOLO !== file) continue
      await page.click(`.sion-pick:has-text("${name}")`)
      await page.waitForTimeout(800)
      await page.fill('.sion-chat input', '¿Qué tal está hoy?')
      await page.keyboard.press('Enter')
      await page.waitForTimeout(1500)
      await page.screenshot({ path: join(shots, `esfera-${file}-pensando.png`) })
      await page.waitForFunction(() => document.querySelector('.sion-state')?.textContent === 'Respondiendo', null, { timeout: 90000 }).catch(() => {})
      await page.waitForTimeout(300)
      await page.screenshot({ path: join(shots, `esfera-${file}-hablando.png`) })
      await page.waitForFunction(() => !/Procesando|Ejecutando|Respondiendo/.test(document.querySelector('.sion-state')?.textContent ?? ''), null, { timeout: 60000 }).catch(() => {})
    }
    await app.close()
    process.exit(0)
  }
  let r = await ask('ponme sublime gracia')
  check(/Sublime gracia/i.test(r) && /prepar/i.test(r), 'Frase libre → prepara la canción con su título exacto')
  r = await ask('sácame en pantalla el salmo 23 versículo 1')
  check(/salmo/i.test(r), 'Frase libre → proyecta el salmo')
  r = await ask('pantalla negra')
  check(/negro/i.test(r), 'Orden exacta → modo clásico al momento (y queda en el chat)')
  r = await ask('¿Cómo está usted hoy?')
  check(!/\b(quieres|puedes|ayudarte|te ayudo)\b/i.test(r), 'Conversación: responde sin tutear')
  r = await ask('pon la de cuan grande')
  check(/Cuán grande/i.test(r) && /Hecho/i.test(r), 'Nombre a medias → busca y prepara la canción correcta')
  // pieza 3: herramientas
  r = await ask('¿Qué versículos van con el arrepentimiento?')
  check(/arrepentimiento/i.test(r) && /\d+:\d+/.test(r) && /Preparo alguno/.test(r), 'INSIGHT: 3 principales en voz y lista por escrito')
  const items = async () => (await inv(page, 'services:current')).items.map((x) => x.title)
  const before = (await items()).length
  r = await ask('añade la canción sublime gracia y la canción santo por siempre al servicio')
  check((await items()).length === before + 2, `Servicio: añade dos canciones de una vez (${(await items()).join(', ')})`)
  r = await ask('borra eso del servicio')
  check((await items()).length === before + 1, 'Servicio: «borra eso» quita lo último añadido')
  r = await ask('mete en el culto de hoy la de cuan grande')
  check((await items()).some((t) => /Cuán grande/.test(t)), 'Frase libre → el cerebro lo añade al servicio')
  r = await ask('pon un aviso que diga el coche rojo tiene las luces encendidas')
  check(/Aviso/i.test(r), 'Aviso en pantalla')
  r = await ask('qué hay en el servicio')
  check(/Sublime gracia/.test(r), 'Dice lo que tiene el servicio')
  r = await ask('recuerda que el pastor se llama Andrés')
  check(/recordar/i.test(r) && existsSync(join(dataDir, 'sion', 'memoria.json')), 'Memoria: guarda lo que se le pide')
  r = await ask('¿Cómo se llama el pastor?')
  check(/Andr[eé]s/i.test(r), 'Memoria: el cerebro lo usa al conversar')
  r = await ask('olvida lo del pastor')
  check(/Olvidado/i.test(r) && !/Andr/.test(readFileSync(join(dataDir, 'sion', 'memoria.json'), 'utf8')), 'Memoria: olvida cuando se le pide')
  if (shots) await page.screenshot({ path: join(shots, 'conversacion.png') })
} finally {
  for (const l of (await import('node:fs')).readFileSync(join(dataDir, 'logs', (await import('node:fs')).readdirSync(join(dataDir, 'logs'))[0]), 'utf8').split('\n').filter((l) => /SION cerebro/.test(l))) console.log('   [tiempos]', l.trim())
  await app.close()
}
console.log(fails ? `\n${fails} fallo(s)` : '\nTodo correcto')
process.exit(fails ? 1 : 0)
