// Laboratorio de activación. Uso: electron main.js <vosk.js> <model.tar.gz> <carpeta wav>
const { app, BrowserWindow } = require('electron')
const http = require('node:http')
const fs = require('node:fs')
const path = require('node:path')
const [voskJs, modelTgz, wavDir] = process.argv.slice(-3)

const page = `<!doctype html><meta charset=utf-8><script src="/vosk.js"></script><script>
let model
async function run(grammar, files) {
  model = model || await Vosk.createModel('/model.tar.gz')
  const ctx = new AudioContext({ sampleRate: 16000 })
  const out = {}
  for (const f of files) {
    const buf = await ctx.decodeAudioData(await (await fetch('/wav/' + f)).arrayBuffer())
    const rec = new model.KaldiRecognizer(16000, grammar)
    const texts = []
    let fin
    const done = new Promise((ok) => { fin = ok; rec.on('result', (m) => { if (m.result.text) texts.push(m.result.text) }) })
    const t = setTimeout(fin, 900)
    rec.acceptWaveformFloat(buf.getChannelData(0), 16000)
    rec.acceptWaveformFloat(new Float32Array(8000), 16000)
    rec.retrieveFinalResult()
    await done; clearTimeout(t)
    out[f] = texts
    rec.remove()
  }
  return out
}
</script>`

const VAR = {
  sion: ['sion', 'sión', 'sí on', 'si on', 'zion'],
  shalom: ['shalom', 'salom', 'shalon', 'salón', 'chalón', 'jalón'],
  edén: ['edén', 'eden', 'éden', 'edem', 'el den', 'ven'],
}
const DECOYS = ['oye', 'canción', 'visión', 'misión', 'son', 'del', 'edificio', 'hermano', 'cómo estás']

const srv = http.createServer((req, res) => {
  const u = decodeURIComponent(req.url)
  let file = null
  if (u === '/') { res.writeHead(200, { 'content-type': 'text/html' }); return res.end(page) }
  if (u === '/vosk.js') file = voskJs
  else if (u === '/model.tar.gz') file = modelTgz
  else if (u.startsWith('/wav/')) file = path.join(wavDir, path.basename(u))
  if (!file || !fs.existsSync(file)) { res.writeHead(404); return res.end() }
  res.writeHead(200); fs.createReadStream(file).pipe(res)
}).listen(0, '127.0.0.1', async () => {
  await app.whenReady()
  const w = new BrowserWindow({ show: false })
  const missing = new Set()
  w.webContents.on('console-message', (_e, _l, msg) => { const m = /missing in vocabulary[^']*'([^']+)'/.exec(msg); if (m) missing.add(m[1]) })
  await w.loadURL('http://127.0.0.1:' + srv.address().port + '/')
  const phrases = fs.readFileSync(path.join(wavDir, 'frases.txt'), 'utf8').trim().split(/\r?\n/)
  const files = fs.readdirSync(wavDir).filter((f) => f.endsWith('.wav'))
  const all = Object.values(VAR).flat().map((v) => 'oye ' + v)
  const grammar = JSON.stringify([...all, ...DECOYS, '[unk]'])
  const t0 = Date.now()
  const res = await w.webContents.executeJavaScript(`run(${JSON.stringify(grammar)}, ${JSON.stringify(files)})`)
  console.log('tiempo ' + (Date.now() - t0) + ' ms · palabras que el modelo no conoce: ' + [...missing].join(', '))
  for (const name of Object.keys(VAR)) {
    const ok = new Set(VAR[name].map((v) => 'oye ' + v))
    console.log('\n=== activo «oye ' + name + '»')
    phrases.forEach((p, i) => {
      const hits = ['Pablo', 'Laura', 'Helena'].filter((v) => (res[v + '-' + i + '.wav'] || []).some((t) => ok.has(t)))
      const should = new RegExp('^oye (' + VAR[name].join('|').replace(/ /g, ' ?') + '|' + (name === 'sion' ? 'síon|sión' : name === 'shalom' ? 'shálom|shalóm' : 'éden') + ')$').test(p)
      if (hits.length || should) console.log((should ? (hits.length === 3 ? 'OK   ' : 'FALLA') : 'SALTA') + ' ' + p.padEnd(28) + hits.join(' ') + '   [' + ['Pablo', 'Laura', 'Helena'].map((v) => (res[v + '-' + i + '.wav'] || []).join('/')).join(' | ') + ']')
    })
  }
  app.exit(0)
})
