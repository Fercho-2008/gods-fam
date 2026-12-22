// GOD'S FAM UPDATE — crea el par de claves de firma (Ed25519). Se ejecuta UNA vez.
//   node scripts/claves-actualizacion.mjs <carpeta-fuera-del-repositorio>
// La clave PRIVADA se guarda en esa carpeta (nunca en el repositorio) y debe copiarse en el secreto
// GF_UPDATE_KEY de GitHub. La PÚBLICA se pega en src/main/update/keys.ts (puede haber varias para cambiar de clave).
import { generateKeyPairSync } from 'node:crypto'
import { existsSync, mkdirSync, writeFileSync } from 'node:fs'
import { join, resolve } from 'node:path'

const dir = process.argv[2]
if (!dir) {
  console.error('Uso: node scripts/claves-actualizacion.mjs <carpeta-fuera-del-repositorio>')
  process.exit(1)
}
const out = resolve(dir)
if (out.startsWith(resolve('.'))) {
  console.error('La carpeta debe estar FUERA del repositorio (es público).')
  process.exit(1)
}
mkdirSync(out, { recursive: true })
const priv = join(out, 'gods-fam-update-privada.pem')
if (existsSync(priv)) {
  console.error(`Ya existe ${priv}. No se sobrescribe.`)
  process.exit(1)
}
const { publicKey, privateKey } = generateKeyPairSync('ed25519')
writeFileSync(priv, privateKey.export({ type: 'pkcs8', format: 'pem' }), { mode: 0o600 })
const pub = publicKey.export({ type: 'spki', format: 'pem' })
writeFileSync(join(out, 'gods-fam-update-publica.pem'), pub)
console.log(`Clave privada: ${priv}\nClave pública (pégala en src/main/update/keys.ts):\n${pub}`)
