/**
 * Formato propio de Biblias de GOD'S FAM (.gfb).
 *
 * Archivo = «GODSFAM-BIBLIA» (14 bytes) + versión (1 byte) + IV (12) + etiqueta (16) + datos cifrados.
 * Datos = JSON de la Biblia comprimido con gzip y cifrado con AES-256-GCM (la etiqueta detecta cualquier
 * modificación o archivo dañado). Otros programas no pueden abrirlo: solo GOD'S FAM tiene la clave.
 *
 * Límite honesto: la clave va dentro del programa. Impide usar los archivos en otros programas o abrirlos
 * a mano, pero alguien con conocimientos que estudie el código de GOD'S FAM podría descifrarlos.
 */
import { createCipheriv, createDecipheriv, randomBytes, scryptSync } from 'node:crypto'
import { gunzipSync, gzipSync } from 'node:zlib'
import type { ParsedBible } from './ewb'

const MAGIC = Buffer.from('GODSFAM-BIBLIA', 'ascii')
const VERSION = 1
const HEAD = MAGIC.length + 1

let key: Buffer | null = null
const getKey = (): Buffer =>
  (key ??= scryptSync('GOD\'S FAM · One family. One purpose. One worship. · Biblias v1', 'Iglesia Maranatha · gfb', 32, { N: 16384, r: 8, p: 1 }))

export function isGfb(head: Buffer): boolean {
  return head.length >= MAGIC.length && head.subarray(0, MAGIC.length).equals(MAGIC)
}

export function encodeGfb(bible: ParsedBible): Buffer {
  const iv = randomBytes(12)
  const header = Buffer.concat([MAGIC, Buffer.from([VERSION])])
  const c = createCipheriv('aes-256-gcm', getKey(), iv)
  c.setAAD(header)
  const body = Buffer.concat([c.update(gzipSync(Buffer.from(JSON.stringify(bible), 'utf8'), { level: 9 })), c.final()])
  return Buffer.concat([header, iv, c.getAuthTag(), body])
}

export function decodeGfb(file: Buffer): ParsedBible {
  if (!isGfb(file)) throw new Error('El archivo no es una Biblia de GOD\'S FAM (.gfb)')
  if (file[MAGIC.length] !== VERSION) throw new Error('Esta Biblia es de una versión más nueva de GOD\'S FAM. Actualiza el programa.')
  const iv = file.subarray(HEAD, HEAD + 12)
  const tag = file.subarray(HEAD + 12, HEAD + 28)
  const d = createDecipheriv('aes-256-gcm', getKey(), iv)
  d.setAAD(file.subarray(0, HEAD))
  d.setAuthTag(tag)
  let plain: Buffer
  try {
    plain = Buffer.concat([d.update(file.subarray(HEAD + 28)), d.final()])
  } catch {
    throw new Error('La Biblia está dañada o ha sido modificada')
  }
  const b = JSON.parse(gunzipSync(plain).toString('utf8')) as ParsedBible
  if (!b || !Array.isArray(b.books) || typeof b.abbrev !== 'string') throw new Error('La Biblia no tiene un contenido válido')
  return b
}
