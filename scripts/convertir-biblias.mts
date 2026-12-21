// Convierte Biblias .ewb (formato moderno o antiguo) o .gfb al formato propio cifrado de GOD'S FAM (.gfb).
// Uso:  npm run biblias:convertir -- "<carpeta con .ewb>" "<carpeta de destino>" [--instalar]
//   --instalar  copia además los .gfb a %APPDATA%\GodsFam\bibles para que el programa los instale al abrirse.
// Los archivos originales no se modifican. NUNCA subir Biblias (ni .ewb ni .gfb) al repositorio.
import { copyFileSync, mkdirSync, readdirSync, writeFileSync } from 'node:fs'
import { homedir } from 'node:os'
import { basename, extname, join } from 'node:path'
import { readFileSync } from 'node:fs'
import { parseEwb, type ParsedBible } from '../src/database/bible/ewb.ts'
import { isEwb2009, parseEwb2009 } from '../src/database/bible/ewb2009.ts'
import { decodeGfb, encodeGfb, isGfb } from '../src/database/bible/gfb.ts'

// Igual que src/database/bible/loadBible.ts (aquí con extensiones .ts para ejecutarlo con Node directamente).
function loadBibleFile(path: string): ParsedBible {
  const buf = readFileSync(path)
  if (isGfb(buf)) return decodeGfb(buf)
  if (isEwb2009(buf)) return parseEwb2009(path)
  return parseEwb(path)
}

const [src, dst] = process.argv.slice(2).filter((a) => !a.startsWith('--'))
const install = process.argv.includes('--instalar')
if (!src || !dst) {
  console.log('Uso: npm run biblias:convertir -- "<carpeta con .ewb>" "<carpeta de destino>" [--instalar]')
  process.exit(1)
}
mkdirSync(dst, { recursive: true })
const appBibles = join(process.env.GODSFAM_DATA_DIR || join(process.env.APPDATA || join(homedir(), 'AppData', 'Roaming'), 'GodsFam'), 'bibles')
if (install) mkdirSync(appBibles, { recursive: true })

let fails = 0
for (const f of readdirSync(src).filter((x) => /\.(ewb|gfb)$/i.test(x))) {
  try {
    const bible = loadBibleFile(join(src, f))
    const name = (bible.abbrev || basename(f, extname(f))).toUpperCase().replace(/[^A-Z0-9-]/g, '') + '.gfb'
    const out = join(dst, name)
    const enc = encodeGfb(bible)
    writeFileSync(out, enc)
    // Comprobación: se vuelve a leer el archivo cifrado y se compara.
    const back = decodeGfb(readFileSync(out))
    const n = (b: typeof bible) => b.books.reduce((a, x) => a + x.verses.length, 0)
    if (n(back) !== n(bible)) throw new Error('la comprobación del archivo cifrado no coincide')
    if (install) copyFileSync(out, join(appBibles, name))
    console.log(`✔ ${f} → ${name}  (${bible.name}, ${bible.books.length} libros, ${n(bible)} versículos, ${(enc.length / 1024 / 1024).toFixed(1)} MB)`)
  } catch (e) {
    fails++
    console.log(`✘ ${f}: ${e instanceof Error ? e.message : e}`)
  }
}
if (install) console.log(`\nCopiadas a ${appBibles}: GOD'S FAM las instalará la próxima vez que se abra.`)
process.exitCode = fails ? 1 : 0
