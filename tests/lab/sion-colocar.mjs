// Laboratorio: colocar la esfera arrastrando desde el panel (datos de prueba aparte).
import { _electron as electron } from 'playwright-core'
import { mkdtempSync, mkdirSync, rmSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '../..')
const shots = resolve(process.argv[2] ?? join(tmpdir(), 'sion-shots'))
mkdirSync(shots, { recursive: true })
const dataDir = mkdtempSync(join(tmpdir(), 'gf-sion-'))
const exe = [join(root, 'node_modules/electron/dist/electron.exe'), resolve(root, '../gods-fam/node_modules/electron/dist/electron.exe')].find(existsSync)
const app = await electron.launch({ executablePath: exe, args: [join(root, 'out/main/index.js')], cwd: root, env: { ...process.env, GODSFAM_DATA_DIR: dataDir, ELECTRON_RENDERER_URL: '', GF_NO_SPLASH: '1' } })
try {
  const page = await app.firstWindow()
  page.on('pageerror', (e) => console.log('[error]', e.message))
  await page.setViewportSize({ width: 1500, height: 860 }).catch(() => {})
  await page.waitForSelector('.app', { timeout: 30000 })
  for (let i = 0; i < 3; i++) await page.keyboard.press('Escape')
  await page.click('.tb-sion-set')
  await page.click('.sion-place')
  await page.waitForSelector('.sion-orb.placing.in')
  await page.waitForTimeout(500)
  await page.screenshot({ path: join(shots, '8-colocar.png') })
  const box = await page.$eval('.sion-orb.placing canvas', (c) => { const r = c.getBoundingClientRect(); return { x: r.x + r.width / 2, y: r.y + r.height / 2 } })
  await page.mouse.move(box.x, box.y)
  await page.mouse.down()
  await page.mouse.move(box.x + 300, box.y - 200, { steps: 12 })
  await page.mouse.move(5000, -500, { steps: 6 }) // fuera de la ventana: debe quedarse dentro
  await page.mouse.move(1200, 300, { steps: 6 })
  await page.mouse.up()
  await page.screenshot({ path: join(shots, '9-arrastrada.png') })
  await page.click('.sion-place-bar button.primary')
  await page.waitForSelector('.sion-panel')
  const s = await page.evaluate(() => window.gf.invoke('settings:get'))
  const cfg = s.data.sion
  console.log('Guardado:', cfg.position, cfg.posX, cfg.posY, '· panel reabierto: sí')
  console.log('Selector muestra:', await page.$eval('.sion-panel select:last-of-type', (e) => e.value).catch(() => '?'))
  // Cancelar no cambia nada
  await page.click('.sion-place')
  await page.waitForSelector('.sion-orb.placing.in')
  await page.keyboard.press('Escape')
  await page.waitForSelector('.sion-panel')
  const s2 = await page.evaluate(() => window.gf.invoke('settings:get'))
  console.log('Tras Esc sin cambios:', s2.data.sion.posX === cfg.posX && s2.data.sion.posY === cfg.posY ? 'sí' : 'NO')
  await page.keyboard.press('Escape')
  await page.waitForTimeout(500)
  console.log('Esfera oculta con el asistente apagado:', (await page.$('.sion-orb')) ? 'NO' : 'sí')
} catch (e) {
  console.error('FALLO:', e.message)
  process.exitCode = 1
} finally {
  await app.close().catch(() => {})
  rmSync(dataDir, { recursive: true, force: true })
}
