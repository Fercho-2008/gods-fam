// GOD'S FAM UPDATE — prepara los archivos de una versión para publicarla en GitHub Releases.
//   node scripts/publicar-version.mjs [--canal stable|beta]
// Necesita el instalador ya generado (release/<versión>/GodsFam-Setup-<versión>-x64.exe) y la clave PRIVADA de firma:
//   GF_UPDATE_KEY (el texto PEM, así la usa GitHub Actions) o GF_UPDATE_KEY_FILE (ruta a un .pem fuera del repositorio).
// Crea junto al instalador: gods-fam-update.json (versión, fecha, novedades del CHANGELOG, esquema de la base de datos,
// tamaño y SHA-256 del instalador) y gods-fam-update.json.sig (firma Ed25519). Comprueba la firma con la clave pública
// del programa antes de terminar: si no coincide, no sirve y se avisa.
import { createHash, createPrivateKey, createPublicKey, sign, verify } from 'node:crypto'
import { createReadStream, existsSync, readFileSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const pkg = JSON.parse(readFileSync('package.json', 'utf8'))
const version = pkg.version
const arg = (n) => {
  const i = process.argv.indexOf(n)
  return i > 0 ? process.argv[i + 1] : undefined
}
const channel = arg('--canal') ?? (version.includes('-') ? 'beta' : 'stable')
if (!['stable', 'beta'].includes(channel)) throw new Error('Canal no válido')
if (channel === 'stable' && version.includes('-')) throw new Error(`Una versión con guion (${version}) solo puede ir al canal de pruebas`)

const dir = join('release', version)
const name = `GodsFam-Setup-${version}-x64.exe`
const exe = join(dir, name)
if (!existsSync(exe)) throw new Error(`No existe ${exe}. Genera antes el instalador (npx electron-builder --win --x64).`)

const sha256 = await new Promise((ok, ko) => {
  const h = createHash('sha256')
  createReadStream(exe).on('data', (c) => h.update(c)).on('error', ko).on('end', () => ok(h.digest('hex')))
})

// esquema de la base de datos = la migración más alta
const schema = Math.max(...[...readFileSync('src/database/migrations.ts', 'utf8').matchAll(/^\s+version: (\d+),/gm)].map((m) => Number(m[1])))

// novedades: sección de esta versión en el CHANGELOG (o «Sin publicar» si aún no tiene la suya)
const log = readFileSync('CHANGELOG.md', 'utf8').replace(/\r/g, '')
const sections = log.split(/^## /m).slice(1)
const sec = sections.find((s) => s.startsWith(`[${version}]`)) ?? sections.find((s) => s.startsWith('[Sin publicar]')) ?? ''
const bullets = (title) => {
  const part = sec.split(/^### /m).find((p) => p.toLowerCase().startsWith(title))
  if (!part) return []
  // una novedad puede ocupar varias líneas (las siguientes van con sangría): se juntan en una sola
  const items = []
  for (const l of part.split('\n')) {
    if (l.startsWith('- ')) items.push(l.slice(2))
    else if (/^\s+\S/.test(l) && items.length) items[items.length - 1] += ' ' + l.trim().replace(/^- /, '')
  }
  return items
    .map((l) => l.replace(/\*\*/g, '').replace(/`/g, '').replace(/\s+/g, ' ').trim())
    .map((l) => (l.length > 480 ? l.slice(0, 477) + '…' : l))
    .slice(0, 40)
}
const manifest = {
  format: 1,
  product: 'gods-fam',
  version,
  channel,
  date: new Date().toISOString(),
  schema,
  notes: { news: [...bullets('añadido'), ...bullets('cambiado')].slice(0, 60), fixes: bullets('corregido'), known: bullets('problemas conocidos') },
  installer: { name, size: statSync(exe).size, sha256 }
}
if (arg('--desde')) manifest.minFrom = arg('--desde')

const pem = process.env.GF_UPDATE_KEY || (process.env.GF_UPDATE_KEY_FILE && readFileSync(process.env.GF_UPDATE_KEY_FILE, 'utf8'))
if (!pem) throw new Error('Falta la clave privada: GF_UPDATE_KEY o GF_UPDATE_KEY_FILE')
const json = Buffer.from(JSON.stringify(manifest, null, 2))
const sig = sign(null, json, createPrivateKey(pem))

// la firma debe validarla una de las claves públicas que lleva el programa
const keysTs = readFileSync('src/main/update/keys.ts', 'utf8')
const pubs = [...keysTs.matchAll(/-----BEGIN PUBLIC KEY-----[\s\S]+?-----END PUBLIC KEY-----/g)].map((m) => m[0])
if (!pubs.some((p) => verify(null, json, createPublicKey(p), sig)))
  throw new Error('La clave privada no corresponde a ninguna clave pública de src/main/update/keys.ts: las instalaciones rechazarían esta versión')

writeFileSync(join(dir, 'gods-fam-update.json'), json)
writeFileSync(join(dir, 'gods-fam-update.json.sig'), sig.toString('base64'))
console.log(`Listo: ${version} (${channel}), esquema ${schema}, ${(manifest.installer.size / 1048576).toFixed(0)} MB, SHA-256 ${sha256.slice(0, 16)}…`)
console.log(`Sube a la Release v${version}: ${name}, gods-fam-update.json y gods-fam-update.json.sig`)
