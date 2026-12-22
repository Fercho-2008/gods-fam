// Laboratorio de SION en la app real (datos de prueba aparte, nunca los del usuario).
// Uso: node tests/lab/sion-ui.mjs <carpeta capturas> [wav con una orden hablada]
//  - sin wav: micrófono real; capturas de botones, panel y esfera; consumo en espera.
//  - con wav: el wav hace de micrófono; comprueba que la orden prepara sin tocar el directo.
import { _electron as electron } from 'playwright-core'
import { mkdtempSync, mkdirSync, rmSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '../..')
const shots = resolve(process.argv[2] ?? join(tmpdir(), 'sion-shots'))
const wav = process.argv[3]
mkdirSync(shots, { recursive: true })
const dataDir = mkdtempSync(join(tmpdir(), 'gf-sion-'))
const exe = [join(root, 'node_modules/electron/dist/electron.exe'), resolve(root, '../gods-fam/node_modules/electron/dist/electron.exe')].find(existsSync)
const args = [join(root, 'out/main/index.js'), '--use-fake-ui-for-media-stream', '--user-data-dir=' + join(dataDir, 'chromium')]
if (wav) args.push('--use-fake-device-for-media-stream', `--use-file-for-fake-audio-capture=${wav}%noloop`)
const log = (...a) => console.log(...a)

const app = await electron.launch({ executablePath: exe, args, cwd: root, env: { ...process.env, GODSFAM_DATA_DIR: dataDir, ELECTRON_RENDERER_URL: '', GF_NO_SPLASH: '1' } })
try {
  app.on('window', (w) => {
    w.on('console', (m) => log('[motor]', m.type(), m.text().slice(0, 300)))
    w.on('pageerror', (e) => log('[motor error]', e.message.slice(0, 300)))
  })
  const page = await app.firstWindow()
  page.on('console', (m) => { if (m.type() === 'error' || m.type() === 'warning' || /SION|vosk|model/i.test(m.text())) log('[consola]', m.type(), m.text().slice(0, 300)) })
  page.on('pageerror', (e) => log('[error]', e.message.slice(0, 300)))
  await page.setViewportSize({ width: 1500, height: 860 }).catch(() => {})
  await page.waitForSelector('.app', { timeout: 30000 })
  for (let i = 0; i < 3; i++) await page.keyboard.press('Escape')
  const inv = (ch, ...a) => page.evaluate(([c, x]) => window.gf.invoke(c, ...x), [ch, a])

  // dispositivos de audio (como los ve la app)
  const devs = await page.evaluate(async () => {
    const s = await navigator.mediaDevices.getUserMedia({ audio: true }).catch(() => null)
    s?.getTracks().forEach((t) => t.stop())
    return (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind.startsWith('audio') && d.deviceId !== 'default' && d.deviceId !== 'communications').map((d) => ({ kind: d.kind, id: d.deviceId, label: d.label }))
  })
  log('Dispositivos:', devs.map((d) => `${d.kind === 'audioinput' ? 'MIC' : 'OUT'} ${d.label}`).join(' | '))
  const mic = devs.find((d) => d.kind === 'audioinput')
  // salida: la que no sea el cable virtual (en el portátil de pruebas, los altavoces)
  const out = devs.find((d) => d.kind === 'audiooutput' && !/cable/i.test(d.label)) ?? devs.find((d) => d.kind === 'audiooutput')

  if (wav) {
    await inv('songs:create', { title: 'Santo por siempre', lyrics: '[Verso 1]\nSanto, santo, santo\n\n[Coro]\nSanto por siempre' })
    await inv('songs:create', { title: 'Cuán grande es él', lyrics: 'Señor mi Dios\n\nCuán grande es él' })
  }
  await page.screenshot({ path: join(shots, '1-barra-apagado.png'), clip: { x: 0, y: 0, width: 1500, height: 120 } })

  // panel propio
  await page.click('.tb-sion-set')
  await page.waitForSelector('.sion-panel')
  await page.screenshot({ path: join(shots, '2-panel-apagado.png') })
  const selects = await page.$$('.sion-panel select')
  await page.waitForFunction(() => document.querySelectorAll('.sion-panel select')[0]?.options.length > 1, null, { timeout: 10000 })
  await selects[0].selectOption(mic?.id ?? '')
  await selects[1].selectOption(out?.id ?? '')
  await page.click('.sion-switch input')
  const t0 = Date.now()
  await page.waitForFunction(() => /En espera|Error/.test(document.querySelector('.sion-state')?.textContent ?? ''), null, { timeout: 60000 })
  const state = await page.textContent('.sion-state')
  log(`Estado tras encender: «${state}» en ${Date.now() - t0} ms`)
  await page.waitForTimeout(800)
  await page.screenshot({ path: join(shots, '3-panel-encendido.png') })

  if (!wav) {
    await page.click('text=Probar la voz')
    await page.waitForTimeout(3500)
    const warn = await page.$eval('.sion-panel', (el) => el.querySelector('.sion-warn')?.textContent ?? '').catch(() => '')
    log('Probar la voz:', warn || 'sin errores')
    await page.keyboard.press('Escape')
    await page.waitForTimeout(400)
    await page.screenshot({ path: join(shots, '4-barra-encendido.png'), clip: { x: 0, y: 0, width: 1500, height: 120 } })
    // consumo en espera (10 s)
    const m0 = await app.evaluate(({ app }) => app.getAppMetrics().map((m) => ({ pid: m.pid, type: m.type, cpu: m.cpu.cumulativeCPUUsage ?? 0, mem: m.memory.workingSetSize })))
    await page.waitForTimeout(10000)
    const m1 = await app.evaluate(({ app }) => app.getAppMetrics().map((m) => ({ pid: m.pid, type: m.type, cpu: m.cpu.percentCPUUsage, mem: m.memory.workingSetSize })))
    const tot = m1.reduce((s, m) => s + m.mem, 0)
    log('En espera: CPU % por proceso =', m1.map((m) => `${m.type}:${m.cpu.toFixed(1)}`).join(' '), `· memoria total ${Math.round(tot / 1024)} MB`)
    void m0
    // botón Hablar → esfera
    await page.click('.tb-sion-talk')
    await page.waitForTimeout(450)
    await page.screenshot({ path: join(shots, '5a-aura.png') })
    await page.waitForSelector('.sion-orb.in', { timeout: 5000 })
    await page.waitForTimeout(900)
    await page.screenshot({ path: join(shots, '5-esfera-escuchando.png') })
    await page.keyboard.press('Escape')
    await page.waitForTimeout(800)
    log('Esfera tras Esc:', await page.$('.sion-orb.in') ? 'sigue visible (MAL)' : 'oculta')
    // apagar → libera el micrófono
    await page.click('.tb-sion-set')
    await page.click('.sion-switch input')
    await page.waitForTimeout(800)
    await page.keyboard.press('Escape')
    const live = await page.evaluate(async () => (await navigator.mediaDevices.enumerateDevices()).length)
    log('Apagado: estado', await page.evaluate(() => document.querySelector('.tb-sion-talk') ? 'botón Hablar visible (MAL)' : 'botón Hablar oculto'), '· dispositivos', live)
  } else {
    console.log('Canciones:', JSON.stringify((await inv('songs:list', { limit: 50 })).data?.map((s) => s.title)))
    await page.evaluate(() => { window.__sayings = []; setInterval(() => { const x = document.querySelector('.sion-orb-text')?.textContent; if (x && window.__sayings.at(-1) !== x) window.__sayings.push(x) }, 100) })
    await page.keyboard.press('Escape')
    const liveBefore = await page.evaluate(() => document.querySelector('.panel-head.live')?.closest('.panel')?.textContent?.slice(0, 80))
    // esperar a que la orden se oiga, se ejecute y se responda
    const heard = await page.waitForFunction(() => window.__sionHeard ?? null, null, { timeout: 1 }).catch(() => null)
    void heard
    await page.waitForSelector('.sion-orb.in', { timeout: 30000 }).catch(() => log('La esfera no apareció'))
    await page.screenshot({ path: join(shots, '6-orden-escuchando.png') })
    await page.waitForFunction(() => /Preparad|No he|encontrado|proyecte/i.test(document.querySelector('.sion-orb-text')?.textContent ?? ''), null, { timeout: 30000 }).catch(() => log('Sin respuesta visible'))
    log('Respuesta en pantalla:', await page.textContent('.sion-orb-text').catch(() => '(nada)'))
    await page.screenshot({ path: join(shots, '7-orden-respuesta.png') })
    const prep = await page.evaluate(() => document.querySelector('.panel-head.prep')?.closest('.panel')?.textContent?.slice(0, 120))
    const liveAfter = await page.evaluate(() => document.querySelector('.panel-head.live')?.closest('.panel')?.textContent?.slice(0, 80))
    log('Dijo:', JSON.stringify(await page.evaluate(() => window.__sayings)))
    log('Asistente al final:', (await inv('settings:get')).data?.sion?.assistant)
    log('Preparado:', prep)
    log('En directo sin cambios:', liveBefore === liveAfter ? 'SÍ' : 'NO', `(${liveAfter})`)
    await page.click('.tb-sion-set')
    await page.waitForSelector('.sion-panel')
    log('Última orden oída:', await page.$eval('.sion-head small', (e) => e.textContent).catch(() => '(ninguna)'))
  }
} catch (e) {
  console.error('FALLO:', e.message)
  process.exitCode = 1
} finally {
  await app.close().catch(() => {})
  rmSync(dataDir, { recursive: true, force: true })
}
