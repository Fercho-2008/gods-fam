// Laboratorio: la barra de herramientas a varios anchos (textos montados, botones fuera de la ventana).
// Uso: node tests/lab/barra.mjs [carpeta capturas]
import { _electron as electron } from 'playwright-core'
import { mkdtempSync, existsSync, mkdirSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '../..')
const shots = process.argv[2] ? resolve(process.argv[2]) : null
if (shots) mkdirSync(shots, { recursive: true })
const dataDir = mkdtempSync(join(tmpdir(), 'gf-barra-'))
const exe = [join(root, 'node_modules/electron/dist/electron.exe'), resolve(root, '../gods-fam/node_modules/electron/dist/electron.exe')].find(existsSync)
const app = await electron.launch({ executablePath: exe, args: [join(root, 'out/main/index.js'), '--user-data-dir=' + join(dataDir, 'chromium')], cwd: root, env: { ...process.env, GODSFAM_DATA_DIR: dataDir, ELECTRON_RENDERER_URL: '', GF_NO_SPLASH: '1' } })
try {
  const page = await app.firstWindow()
  await page.waitForSelector('.app', { timeout: 30000 })
  for (let i = 0; i < 3; i++) await page.keyboard.press('Escape')
  for (const w of [1920, 1366, 1280, 1200, 1100, 1000, 900, 800]) {
    await page.setViewportSize({ width: w, height: 760 })
    await page.waitForTimeout(250)
    const r = await page.evaluate(() => {
      const bar = document.querySelector('.toolbar')
      const btns = [...document.querySelectorAll('.toolbar .tb-btn, .toolbar .tb-golive')].filter((b) => b.offsetParent)
      const boxes = btns.map((b) => ({ t: (b.textContent || '').trim(), r: b.getBoundingClientRect() }))
      const montados = []
      for (let i = 0; i < boxes.length; i++)
        for (let j = i + 1; j < boxes.length; j++) {
          const a = boxes[i].r, b = boxes[j].r
          if (a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom && b.top < a.bottom) montados.push(boxes[i].t + ' / ' + boxes[j].t)
        }
      const desbordan = btns.filter((b) => b.scrollWidth > b.clientWidth + 1).map((b) => (b.textContent || '').trim())
      const fuera = boxes.filter((b) => b.r.right > window.innerWidth + 1).map((b) => b.t)
      const anchos = [...bar.children].map((c) => c.className.split(' ')[0] + ':' + Math.round(c.getBoundingClientRect().width))
      const grandes = btns.filter((b) => b.getBoundingClientRect().width > 50).map((b) => (b.textContent || '').trim() + ':' + Math.round(b.getBoundingClientRect().width))
      return { montados, desbordan, fuera, barra: bar.scrollWidth > bar.clientWidth + 1, anchos, grandes: fuera.length ? grandes : undefined }
    })
    console.log(w + ' px:', JSON.stringify(r))
    if (shots) await page.screenshot({ path: join(shots, `barra-${w}.png`), clip: { x: 0, y: 0, width: w, height: 90 } })
  }
} finally {
  await app.close().catch(() => {})
}
