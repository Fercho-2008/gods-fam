/**
 * Certificado propio para GOD'S FAM SUNDAY (conexión cifrada en la red local), creado en el propio ordenador sin Internet.
 *
 * Por qué: los navegadores de los móviles solo dejan usar el micrófono en páginas cifradas (https). Como no hay un dominio
 * ni una autoridad que lo firme, el certificado se firma a sí mismo: la primera vez el móvil avisa y hay que aceptar.
 * Clave ECDSA P-256 (pequeña y rápida). Se guarda en %APPDATA%\GodsFam\remote y dura 10 años.
 */
import { createHash, generateKeyPairSync, randomBytes, sign, X509Certificate } from 'node:crypto'
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

// ------------------------------------------------------------------ DER mínimo (lo justo para un certificado)
function len(n: number): Buffer {
  if (n < 0x80) return Buffer.from([n])
  const b: number[] = []
  while (n > 0) {
    b.unshift(n & 0xff)
    n >>= 8
  }
  return Buffer.from([0x80 | b.length, ...b])
}
const tlv = (tag: number, body: Buffer): Buffer => Buffer.concat([Buffer.from([tag]), len(body.length), body])
const seq = (...parts: Buffer[]): Buffer => tlv(0x30, Buffer.concat(parts))
const set = (...parts: Buffer[]): Buffer => tlv(0x31, Buffer.concat(parts))
const int = (b: Buffer): Buffer => tlv(0x02, b[0] & 0x80 ? Buffer.concat([Buffer.from([0]), b]) : b)
const utf8 = (s: string): Buffer => tlv(0x0c, Buffer.from(s, 'utf8'))
const bits = (b: Buffer): Buffer => tlv(0x03, Buffer.concat([Buffer.from([0]), b]))
const octets = (b: Buffer): Buffer => tlv(0x04, b)
function oid(s: string): Buffer {
  const p = s.split('.').map(Number)
  const out = [40 * p[0] + p[1]]
  for (const v of p.slice(2)) {
    const enc = [v & 0x7f]
    let x = v >> 7
    while (x > 0) {
      enc.unshift(0x80 | (x & 0x7f))
      x >>= 7
    }
    out.push(...enc)
  }
  return tlv(0x06, Buffer.from(out))
}
function time(d: Date): Buffer {
  const z = (n: number): string => String(n).padStart(2, '0')
  const s = `${d.getUTCFullYear()}${z(d.getUTCMonth() + 1)}${z(d.getUTCDate())}${z(d.getUTCHours())}${z(d.getUTCMinutes())}${z(d.getUTCSeconds())}Z`
  return tlv(0x18, Buffer.from(s)) // GeneralizedTime (vale para cualquier año)
}

const ECDSA_SHA256 = seq(oid('1.2.840.10045.4.3.2'))

/** Crea un certificado autofirmado (PEM) con la clave dada. `ips` va en «nombres alternativos» (no es obligatorio). */
export function makeCertificate(name: string, ips: string[] = []): { key: string; cert: string } {
  const { privateKey, publicKey } = generateKeyPairSync('ec', { namedCurve: 'P-256' })
  const spki = publicKey.export({ type: 'spki', format: 'der' })
  const subject = seq(set(seq(oid('2.5.4.3'), utf8(name))), set(seq(oid('2.5.4.10'), utf8("GOD'S FAM"))))
  const now = new Date(Date.now() - 24 * 3600_000)
  const until = new Date(now.getTime() + 10 * 365 * 24 * 3600_000)
  const serial = randomBytes(12)
  serial[0] &= 0x7f
  const keyId = createHash('sha1').update(spki).digest()
  const san = Buffer.concat([
    tlv(0x82, Buffer.from('localhost')),
    ...ips.map((ip) => tlv(0x87, Buffer.from(ip.split('.').map(Number))))
  ])
  const exts = tlv(
    0xa3,
    seq(
      seq(oid('2.5.29.19'), tlv(0x01, Buffer.from([0xff])), octets(seq())), // no es una autoridad
      seq(oid('2.5.29.15'), tlv(0x01, Buffer.from([0xff])), octets(bits(Buffer.from([0x80])))), // firma digital
      seq(oid('2.5.29.37'), octets(seq(oid('1.3.6.1.5.5.7.3.1')))), // servidor web
      seq(oid('2.5.29.14'), octets(octets(keyId))),
      seq(oid('2.5.29.17'), octets(tlv(0x30, san)))
    )
  )
  const tbs = seq(tlv(0xa0, int(Buffer.from([2]))), int(serial), ECDSA_SHA256, subject, seq(time(now), time(until)), subject, spki, exts)
  const sig = sign('sha256', tbs, { key: privateKey, dsaEncoding: 'der' })
  const der = seq(tbs, ECDSA_SHA256, bits(sig))
  const pem = (label: string, b: Buffer): string => `-----BEGIN ${label}-----\n${b.toString('base64').match(/.{1,64}/g)!.join('\n')}\n-----END ${label}-----\n`
  return { key: privateKey.export({ type: 'pkcs8', format: 'pem' }) as string, cert: pem('CERTIFICATE', der) }
}

/** Lee el certificado guardado o crea uno nuevo (una sola vez: si cambiara, los móviles volverían a avisar). */
export function loadOrCreateCertificate(dir: string, ips: string[]): { key: string; cert: string } {
  const keyPath = join(dir, 'clave.pem')
  const certPath = join(dir, 'certificado.pem')
  if (existsSync(keyPath) && existsSync(certPath)) {
    try {
      const key = readFileSync(keyPath, 'utf8')
      const cert = readFileSync(certPath, 'utf8')
      if (new Date(new X509Certificate(cert).validTo).getTime() > Date.now() + 30 * 24 * 3600_000) return { key, cert }
    } catch {
      /* dañado: se crea otro */
    }
  }
  const made = makeCertificate("GOD'S FAM Sunday", ips)
  mkdirSync(dir, { recursive: true })
  writeFileSync(keyPath, made.key, { mode: 0o600 })
  writeFileSync(certPath, made.cert)
  return made
}
