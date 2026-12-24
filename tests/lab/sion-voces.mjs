// Laboratorio: voces naturales de SION (Piper 1.5 aparte) en la app real, con datos de prueba aparte.
// Uso: node tests/lab/sion-voces.mjs <carpeta para los .wav>
//   GF_VOZ_RT=<carpeta con el motor ya preparado> y GF_VOCES=<carpeta con los .onnx>: se copian en vez de descargar.
//   Sin ellas: DESCARGA DE VERDAD (~280 MB) desde las direcciones del programa, con las huellas comprobadas.
import { _electron as electron } from 'playwright-core'
import { mkdtempSync, existsSync, writeFileSync, cpSync, mkdirSync, linkSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'

const root = resolve(import.meta.dirname, '../..')
const [outDir = tmpdir()] = process.argv.slice(2)
const dataDir = mkdtempSync(join(tmpdir(), 'gf-voces-'))
const voces = join(dataDir, 'sion', 'voces')
mkdirSync(voces, { recursive: true })
if (process.env.GF_VOZ_RT) {
  cpSync(process.env.GF_VOZ_RT, join(voces, 'piper-1.9.2-py3.12.10'), { recursive: true })
  writeFileSync(join(voces, 'piper-1.9.2-py3.12.10', 'ok'), 'prueba')
}
if (process.env.GF_VOCES) {
  for (const f of ['dancenteno/es_ES-bruno-ultimo-medium.onnx', 'dancenteno/es_ES-bruno-ultimo-medium.onnx.json', 'hircoir/es_MX-claude-14947-epoch-high.onnx', 'hircoir/es_MX-claude-14947-epoch-high.onnx.json', 'es_ES-sharvard-medium.onnx', 'es_ES-sharvard-medium.onnx.json'])
    linkSync(join(process.env.GF_VOCES, f), join(voces, f.split('/').pop()))
}
const exe = [join(root, 'node_modules/electron/dist/electron.exe'), resolve(root, '../gods-fam/node_modules/electron/dist/electron.exe')].find(existsSync)
let fails = 0
const check = (ok, what) => { console.log(ok ? '✔' : '✘', what); if (!ok) fails++ }

const app = await electron.launch({ executablePath: exe, args: [join(root, 'out/main/index.js'), '--user-data-dir=' + join(dataDir, 'chromium')], cwd: root, env: { ...process.env, GODSFAM_DATA_DIR: dataDir, ELECTRON_RENDERER_URL: '', GF_NO_SPLASH: '1' } })
try {
  const page = await app.firstWindow()
  await page.waitForSelector('.app', { timeout: 30000 })
  const inv = async (ch, ...a) => { const r = await page.evaluate(([c, x]) => window.gf.invoke(c, ...x), [ch, a]); if (!r.ok) throw new Error(ch + ': ' + JSON.stringify(r.error)); return r.data }
  const s0 = await inv('settings:get')
  check(s0.sion.natural === true, 'Voz natural activada por defecto')
  await inv('settings:update', { sion: { enabled: true } })
  let st = await inv('sion:natural')
  console.log('   estado:', st.state, st.total ? `(${(st.total / 1e6).toFixed(0)} MB por descargar)` : '')
  if (st.state === 'missing') {
    const t0 = Date.now()
    await inv('sion:naturalDownload')
    console.log(`   descargado en ${((Date.now() - t0) / 1000).toFixed(0)} s`)
    st = await inv('sion:natural')
  }
  check(st.state === 'off' || st.state === 'ready', `Todo descargado y comprobado (${st.state})`)
  const lines = {
    Pablo: 'Buenas tardes, señor. Todo está preparado para el culto. ¿Quiere que proyecte Juan 3:16?',
    Helena: 'Tranquilo, señor. He encontrado tres pasajes sobre el arrepentimiento.',
    Laura: '¡Listo, señor! Ya he añadido Hechos 3:19 al servicio.'
  }
  for (const [voice, text] of Object.entries(lines)) {
    for (const round of [1, 2]) {
      const t0 = Date.now()
      const r = await inv('sion:speak', text, voice, 1)
      const ms = Date.now() - t0
      const natural = /Bruno|claude|sharvard/i.test(r.voice)
      check(!!r.wav && natural, `${voice} → ${r.voice} · ${round === 1 ? 'primera vez' : 'segunda'} ${ms} ms${r.pitch && r.pitch !== 1 ? ` · tono ×${r.pitch}` : ''}`)
      if (round === 1) writeFileSync(join(outDir, `voz-${r.voice.split(' ')[0].toLowerCase()}.wav`), Buffer.from(r.wav, 'base64'))
    }
  }
  const st2 = await inv('sion:natural')
  console.log(`   memoria del motor de voz: ${st2.memMb ?? '?'} MB`)
  // apagada: vuelve la voz de Windows
  await inv('settings:update', { sion: { natural: false } })
  const w = await inv('sion:speak', 'Prueba con la voz de Windows.', 'Pablo', 1)
  check(!/Bruno/.test(w.voice), `Sin voz natural habla Windows (${w.voice})`)
  check((await inv('sion:natural')).state === 'off', 'Al desactivarla, el motor de voz se cierra')
} catch (e) {
  console.log('✘ Error:', e.message)
  fails++
} finally {
  await app.close().catch(() => {})
}
console.log(fails ? `\n${fails} fallo(s)` : '\nTodo correcto')
process.exit(fails ? 1 : 0)
