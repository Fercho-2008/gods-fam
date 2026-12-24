// Laboratorio: interfaz más limpia y manejo (0.6.0). Doble clic preparar/proyectar, Intro, buscar escribiendo,
// textos de ayuda opcionales, menú «Actualizaciones…», miniaturas del editor. Datos aparte; nunca toca %APPDATA%.
// Uso: node tests/lab/interfaz-limpia.mjs [carpeta para capturas]
import { _electron as electron } from 'playwright-core'
import { mkdtempSync, existsSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '../..')
const [shots = tmpdir()] = process.argv.slice(2)
const dataDir = mkdtempSync(join(tmpdir(), 'gf-limpia-'))
const exe = [join(root, 'node_modules/electron/dist/electron.exe'), resolve(root, '../gods-fam/node_modules/electron/dist/electron.exe')].find(existsSync)
let fails = 0
const check = (ok, what) => { console.log(ok ? '✔' : '✘', what); if (!ok) fails++ }

const app = await electron.launch({ executablePath: exe, args: [join(root, 'out/main/index.js'), '--user-data-dir=' + join(dataDir, 'chromium')], cwd: root, env: { ...process.env, GODSFAM_DATA_DIR: dataDir, ELECTRON_RENDERER_URL: '', GF_NO_SPLASH: '1' } })
try {
  const page = await app.firstWindow()
  page.on('pageerror', (e) => console.log('[error]', e.message.slice(0, 300)))
  await page.setViewportSize({ width: 1500, height: 860 }).catch(() => {})
  await page.waitForSelector('.app', { timeout: 30000 })
  for (let i = 0; i < 3; i++) await page.keyboard.press('Escape')
  const inv = async (ch, ...a) => { const r = await page.evaluate(([c, x]) => window.gf.invoke(c, ...x), [ch, a]); if (!r.ok) throw new Error(ch + ': ' + JSON.stringify(r.error)); return r.data }
  for (const [title, lyrics] of [['Sublime gracia', 'Sublime gracia del Señor\nque a mí pecador salvó\n\nFui ciego mas hoy veo yo\nperdido y Él me halló'], ['Cuán grande es Él', 'Señor mi Dios al contemplar los cielos\n\nMi corazón entona la canción'], ['Al que está sentado', 'Al que está sentado en el trono\n\nSea la gloria']])
    await inv('songs:create', { title, lyrics })
  await page.click('.lib-tab:has-text("Medios")'); await page.click('.lib-tab:has-text("Canciones")')
  await page.waitForFunction(() => document.querySelectorAll('table.grid tbody tr').length === 3)

  // 1) quitado: Blanco en la barra, Negro/Blanco/Limpiar junto a En directo, PREVIA / LIVE
  check(!(await page.locator('.toolbar .tb-btn:has-text("Blanco")').count()), 'Barra de arriba sin «Blanco»')
  check(!(await page.locator('.out-modes').count()), 'Sin Negro / Blanco / Limpiar junto a «En directo»')
  check(!(await page.locator('.monitor .badge').count()), 'Sin etiquetas PREVIA / LIVE')
  check(await page.locator('.titlebar .net.icon svg').count() === 1 && !/Internet: sí/.test(await page.textContent('.titlebar')), 'Internet: solo un icono')
  check(!/Guardado automático/.test(await page.textContent('.statusbar')), 'Barra de estado con iconos (sin textos largos)')
  await page.screenshot({ path: join(shots, 'limpia-general.png') })

  // 2) doble clic: prepara; otro doble clic sobre la ya preparada: proyecta
  await page.dblclick('table.grid td:has-text("Cuán grande es Él")')
  await page.waitForFunction(() => /Cuán grande/.test(document.querySelector('.panel-head.prep .sub')?.textContent ?? ''))
  await page.waitForTimeout(400)
  check(!/Cuán grande/.test((await page.textContent('.panel-head.live .sub')) ?? ''), 'Doble clic en una canción nueva: solo la prepara')
  await page.dblclick('table.grid td:has-text("Cuán grande es Él")')
  await page.waitForFunction(() => /Cuán grande/.test(document.querySelector('.panel-head.live .sub')?.textContent ?? ''), null, { timeout: 4000 }).catch(() => {})
  check(/Cuán grande/.test((await page.textContent('.panel-head.live .sub')) ?? ''), 'Otro doble clic sobre la ya preparada: la proyecta')
  check(!(await page.locator('.svc-item').count()), 'El doble clic ya no la añade al servicio')

  // 3) buscar escribiendo + Intro
  await page.keyboard.type('sub')
  await page.waitForFunction(() => /Sublime/.test(document.querySelector('table.grid tr.sel')?.textContent ?? ''), null, { timeout: 3000 }).catch(() => {})
  check(/Sublime/.test((await page.textContent('table.grid tr.sel')) ?? ''), 'Escribir «sub» salta a «Sublime gracia» (y la prepara)')
  await page.waitForFunction(() => /Sublime/.test(document.querySelector('.panel-head.prep .sub')?.textContent ?? ''))
  await page.keyboard.press('Enter')
  await page.waitForFunction(() => /Sublime/.test(document.querySelector('.panel-head.live .sub')?.textContent ?? ''), null, { timeout: 3000 }).catch(() => {})
  check(/Sublime/.test((await page.textContent('.panel-head.live .sub')) ?? ''), 'Intro sobre la preparada: la proyecta')
  await page.keyboard.press('ArrowUp')
  await page.waitForTimeout(300)
  check(!/Sublime/.test((await page.textContent('table.grid tr.sel')) ?? ''), 'Flecha arriba: pasa a la anterior de la lista')

  // 4) clic derecho → añadir al servicio
  await page.click('table.grid td:has-text("Al que está sentado")', { button: 'right' })
  await page.click('.ctxmenu button:has-text("Añadir al servicio")')
  await page.waitForFunction(() => document.querySelectorAll('.svc-item').length === 1)
  check(true, 'Clic derecho → «Añadir al servicio»')

  // 5) textos de ayuda: casilla en Ajustes → General
  await page.keyboard.press('Control+,')
  await page.waitForSelector('#set-hints')
  check(await page.isChecked('#set-hints'), 'Casilla «Mostrar textos de ayuda» en Ajustes → General, activada por defecto')
  await page.click('#set-hints')
  await page.waitForFunction(() => document.documentElement.hasAttribute('data-nohints'))
  await page.keyboard.press('Escape')
  check(true, 'Sin textos de ayuda al desactivarlos')
  await page.screenshot({ path: join(shots, 'limpia-sin-ayudas.png') })
  await page.keyboard.press('Control+,')
  await page.waitForSelector('#set-hints')
  console.log('  diálogos abiertos:', await page.locator('.dialog').count(), 'marcada:', await page.isChecked('#set-hints'), 'ajuste:', (await inv('settings:get')).ui.hints)
  await page.click('#set-hints')
  await page.waitForTimeout(500)
  console.log('  tras clic:', await page.isChecked('#set-hints'), (await inv('settings:get')).ui.hints)
  check(!(await page.evaluate(() => document.documentElement.hasAttribute('data-nohints'))), 'Se vuelven a activar')
  await page.keyboard.press('Escape')
  // 6) menú Configuración → Actualizaciones…
  await page.click('.menu-btn:has-text("Configuración")')
  await page.click('text=Actualizaciones…')
  await page.waitForSelector('.dialog')
  check(await page.locator('.dialog button.on:has-text("Actualizaciones")').count() === 1, 'Configuración → «Actualizaciones…» abre ese apartado')
  await page.keyboard.press('Escape')

  // 7) editor de canciones: las miniaturas se ven
  await page.click('table.grid td:has-text("Sublime gracia")', { button: 'right' })
  await page.click('.ctxmenu button:has-text("Editar")')
  await page.waitForSelector('.se-thumbs .thumb')
  const h = await page.$eval('.se-thumbs .thumb', (e) => e.getBoundingClientRect().height)
  check(h > 50, `Miniaturas del editor visibles (${Math.round(h)} px de alto)`)
  await page.screenshot({ path: join(shots, 'limpia-editor.png') })
} catch (e) {
  console.log('✘ Error:', e.message)
  fails++
} finally {
  await app.close().catch(() => {})
}
console.log(fails ? `\n${fails} fallo(s)` : '\nTodo correcto')
process.exit(fails ? 1 : 0)
