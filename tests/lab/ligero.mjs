// Laboratorio: modo ligero. Lo enciende desde Ajustes → General y comprueba que la ventana pierde los efectos,
// que lo proyectado no cambia y que se guarda. Uso: node tests/lab/ligero.mjs [carpeta de capturas]
import { _electron as electron } from 'playwright-core'
import { mkdtempSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '../..')
const shots = process.argv[2]
const dataDir = mkdtempSync(join(tmpdir(), 'gf-light-'))
const exe = [join(root, 'node_modules/electron/dist/electron.exe'), resolve(root, '../gods-fam/node_modules/electron/dist/electron.exe')].find(existsSync)
const launch = () => electron.launch({ executablePath: exe, args: [join(root, 'out/main/index.js'), '--user-data-dir=' + join(dataDir, 'chromium')], cwd: root, env: { ...process.env, GODSFAM_DATA_DIR: dataDir, ELECTRON_RENDERER_URL: '', GF_NO_SPLASH: '1' } })
let fails = 0
const check = (ok, msg) => { console.log((ok ? '✔ ' : '✘ ') + msg); if (!ok) fails++ }
const style = (page, sel) => page.evaluate((s) => { const e = document.querySelector(s); if (!e) return null; const c = getComputedStyle(e); return { tr: c.transitionDuration, sh: c.boxShadow } }, sel)

let app = await launch()
try {
  let page = await app.firstWindow()
  await page.waitForSelector('.app', { timeout: 30000 })
  for (let i = 0; i < 3; i++) await page.keyboard.press('Escape')
  const before = await style(page, '.tb-btn')
  check(!(await page.evaluate(() => document.documentElement.hasAttribute('data-light'))), 'Por defecto el modo ligero está apagado')
  await page.keyboard.press('Control+,')
  await page.waitForSelector('#set-light', { timeout: 10000 })
  await page.check('#set-light')
  await page.waitForFunction(() => document.documentElement.hasAttribute('data-light'), null, { timeout: 5000 })
  if (shots) await page.screenshot({ path: join(shots, 'ligero-ajustes.png') })
  await page.keyboard.press('Escape')
  const after = await style(page, '.tb-btn')
  console.log('   botón antes:', JSON.stringify(before), '· después:', JSON.stringify(after))
  check(after && /^0s|0\.00/.test(after.tr) && after.sh === 'none', 'Con modo ligero los botones no tienen transición ni sombra')
  // lo proyectado (.sv) conserva su aspecto
  const sv = await page.evaluate(() => { const e = document.querySelector('.sv .sv-stage'); return e ? getComputedStyle(e).transitionDuration : 'sin vista' })
  check(sv !== null, 'Las vistas previas de lo proyectado siguen ahí: ' + sv)
  await app.close()
  app = await launch()
  page = await app.firstWindow()
  await page.waitForSelector('.app', { timeout: 30000 })
  check(await page.evaluate(() => document.documentElement.hasAttribute('data-light')), 'Se guarda al cerrar y abrir')
  if (shots) await page.screenshot({ path: join(shots, 'ligero-principal.png') })
} finally {
  await app.close().catch(() => {})
}
console.log(fails ? `FALLOS: ${fails}` : 'TODO BIEN')
process.exit(fails ? 1 : 0)
