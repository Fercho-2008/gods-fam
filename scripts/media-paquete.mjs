// GOD'S FAM MEDIA — prepara el paquete de la galería para publicarlo por Internet (sin publicar el programa).
//   node scripts/media-paquete.mjs            → release-media/gods-fam-media.json + .sig
// Junta los archivos de resources/media en un único JSON, comprueba que tiene el formato que acepta el programa y lo
// firma con la clave PRIVADA de GOD'S FAM UPDATE (GF_UPDATE_KEY = texto PEM, o GF_UPDATE_KEY_FILE = ruta a un .pem
// fuera del repositorio). Antes de terminar comprueba la firma con las claves públicas del programa.
// Para publicar cambios de la galería: sube «rev» en resources/media/paquete.json y haz push a main (lo hace el
// workflow «Publicar galería MEDIA»).
import { createPrivateKey, createPublicKey, sign, verify } from 'node:crypto'
import { mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'

const SRC = 'resources/media'
const OUT = 'release-media'
const SAFE = /^(?:[a-z0-9_-]+\/)*[a-z0-9_-]+(?:\.[a-z0-9_-]+)*\.(?:html|js|css|json|svg)$/i

const meta = JSON.parse(readFileSync(join(SRC, 'paquete.json'), 'utf8'))
if (!Number.isInteger(meta.rev) || meta.rev < 1) throw new Error('paquete.json: «rev» debe ser un número entero ≥ 1')
if (!/^\d+\.\d+\.\d+$/.test(meta.minApp)) throw new Error('paquete.json: «minApp» debe ser una versión X.Y.Z')

const files = {}
const walk = (d) => {
  for (const name of readdirSync(d)) {
    const full = join(d, name)
    if (statSync(full).isDirectory()) walk(full)
    else {
      const rel = relative(SRC, full).split(sep).join('/')
      if (rel === 'paquete.json') continue
      if (!SAFE.test(rel)) throw new Error(`Archivo no permitido en la galería: ${rel} (solo html, js, css, json o svg con nombres sencillos)`)
      files[rel] = readFileSync(full, 'utf8')
    }
  }
}
walk(SRC)
if (!files['index.html']) throw new Error('Falta resources/media/index.html')
// cada script que carga la página tiene que estar en el paquete
for (const m of files['index.html'].matchAll(/<script src="([^"]+)"/g)) if (!files[m[1]]) throw new Error(`index.html carga ${m[1]}, que no existe`)

const pkg = { format: 1, product: 'gods-fam-media', rev: meta.rev, date: new Date().toISOString(), minApp: meta.minApp, files }
const json = Buffer.from(JSON.stringify(pkg))
if (json.length > 8 * 1024 * 1024) throw new Error('El paquete pasa de 8 MB')

const pem = process.env.GF_UPDATE_KEY || (process.env.GF_UPDATE_KEY_FILE && readFileSync(process.env.GF_UPDATE_KEY_FILE, 'utf8'))
if (!pem) throw new Error('Falta la clave privada: GF_UPDATE_KEY o GF_UPDATE_KEY_FILE')
const sig = sign(null, json, createPrivateKey(pem))
const keysTs = readFileSync('src/main/update/keys.ts', 'utf8')
const pubs = [...keysTs.matchAll(/-----BEGIN PUBLIC KEY-----[\s\S]+?-----END PUBLIC KEY-----/g)].map((m) => m[0])
if (!pubs.some((p) => verify(null, json, createPublicKey(p), sig))) throw new Error('La clave privada no corresponde a ninguna clave pública del programa')

mkdirSync(OUT, { recursive: true })
writeFileSync(join(OUT, 'gods-fam-media.json'), json)
writeFileSync(join(OUT, 'gods-fam-media.json.sig'), sig.toString('base64'))
console.log(`Galería MEDIA rev ${meta.rev} lista: ${Object.keys(files).length} archivos, ${(json.length / 1024).toFixed(0)} KB, necesita GOD'S FAM ${meta.minApp}`)
