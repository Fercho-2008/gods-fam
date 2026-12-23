// Prepara el modelo de voz en español de SION (Vosk small-es 0.42, Apache-2.0) en resources/sion/modelo-es.tar.gz.
// Se descarga UNA vez (al compilar), se comprueba su huella SHA-256 y va dentro del instalador: la app nunca descarga nada.
// Uso: node scripts/sion-modelo.mjs   (no hace nada si el modelo ya está)
//      --opcional: si no hay Internet avisa y sigue (lo usa `npm run build`; el instalador se hace SIN --opcional)
import { createHash } from 'node:crypto'
import { execFileSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const URL_MODEL = 'https://alphacephei.com/vosk/models/vosk-model-small-es-0.42.zip'
const SHA256 = '09b239888f633ef2f0b4e09736e3d9936acfd810bc65d53fad45261762c6511f'
const NAME = 'vosk-model-small-es-0.42'
const out = join('resources', 'sion', 'modelo-es.tar.gz')
const optional = process.argv.includes('--opcional')

if (existsSync(out)) {
  console.log('Modelo de SION ya preparado: ' + out)
  process.exit(0)
}
const tmp = mkdtempSync(join(tmpdir(), 'gf-sion-'))
try {
  console.log('Descargando el modelo de voz (38 MB)…')
  const res = await fetch(URL_MODEL)
  if (!res.ok) throw new Error('No se pudo descargar el modelo: HTTP ' + res.status)
  const zip = Buffer.from(await res.arrayBuffer())
  const sum = createHash('sha256').update(zip).digest('hex')
  if (sum !== SHA256) throw new Error('La huella del modelo no coincide (' + sum + '): no se usa.')
  writeFileSync(join(tmp, 'm.zip'), zip)
  execFileSync('tar', ['-xf', 'm.zip'], { cwd: tmp })
  if (!existsSync(join(tmp, NAME, 'am', 'final.mdl'))) throw new Error('El ZIP no tiene la estructura esperada.')
  mkdirSync(join('resources', 'sion'), { recursive: true })
  execFileSync('tar', ['-czf', join(process.cwd(), out), '-C', tmp, NAME])
  // LEEME.txt está en el repositorio: solo se escribe si su contenido cambia (sin contar los saltos de línea). Si no,
  // git lo vería como «cambio local» y el acceso directo dejaría de actualizar la copia del escritorio.
  const leeme = join('resources', 'sion', 'LEEME.txt')
  const text = readFileSync(join(tmp, NAME, 'README')).toString() + '\n\nModelo Vosk ' + NAME + ' — licencia Apache-2.0 (https://alphacephei.com/vosk/models).\n'
  const norm = (s) => s.replace(/\r\n/g, '\n').trim()
  if (!existsSync(leeme) || norm(readFileSync(leeme, 'utf8')) !== norm(text)) writeFileSync(leeme, text)
  console.log('Modelo de SION preparado: ' + out)
} catch (e) {
  if (!optional) throw e
  console.warn('Aviso: no se pudo preparar el modelo de voz (' + (e instanceof Error ? e.message : e) + '). El asistente de voz no funcionará hasta compilar con Internet.')
} finally {
  rmSync(tmp, { recursive: true, force: true })
}
