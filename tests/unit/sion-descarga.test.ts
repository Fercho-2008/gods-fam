/**
 * Descargas de SION (cerebro, oídos, voces): el límite de tiempo es para conectar o para estar parada, no para el archivo
 * entero, y si se corta sigue donde se quedó. Con GF_REAL_DOWNLOAD=1 descarga de verdad el modelo ligero (1,8 GB).
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createHash } from 'node:crypto'
import { existsSync, mkdtempSync, readFileSync, statSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { fetchVerified } from '../../src/main/sion/brain'
import { BRAIN_MODELS } from '../../src/shared/sion/brain'

const data = Buffer.from(Array.from({ length: 300000 }, (_, i) => (i * 7) % 251))
const file = { name: 'prueba.bin', url: 'https://huggingface.co/prueba/prueba.bin', bytes: data.length, sha256: createHash('sha256').update(data).digest('hex') }

/** Respuesta que manda ``body`` a trozos y, si ``cutAt``, se corta ahí con un error de red. */
function streamed(body: Buffer, status: number, cutAt?: number, delayMs = 0): Response {
  let sent = 0
  const stream = new ReadableStream({
    async pull(c) {
      if (delayMs) await new Promise((r) => setTimeout(r, delayMs))
      if (cutAt != null && sent >= cutAt) return c.error(new Error('conexión cortada'))
      if (sent >= body.length) return c.close()
      const n = Math.min(32768, body.length - sent, cutAt != null ? cutAt - sent : Infinity)
      c.enqueue(new Uint8Array(body.subarray(sent, sent + n)))
      sent += n
    }
  })
  return new Response(stream, { status })
}

afterEach(() => vi.unstubAllGlobals())

describe('Descargas de SION', () => {
  it('si se corta a mitad, sigue donde se quedó (Range) y comprueba la huella', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'gf-desc-'))
    const ranges: (string | null)[] = []
    let call = 0
    vi.stubGlobal('fetch', async (_url: string, init: RequestInit) => {
      const range = (init.headers as Record<string, string>)?.Range ?? null
      ranges.push(range)
      call++
      if (call === 1) return streamed(data, 200, 100000)
      const from = Number(/bytes=(\d+)-/.exec(range ?? '')?.[1] ?? 0)
      return streamed(data.subarray(from), 206)
    })
    await fetchVerified(file, join(dir, file.name), () => {}, { retryMs: 10 })
    // sigue desde lo que quedó guardado de verdad (el último trozo a medias se pierde)
    expect(ranges[0]).toBeNull()
    expect(ranges.length).toBe(2)
    expect(Number(/bytes=(\d+)-/.exec(ranges[1] ?? '')?.[1])).toBeGreaterThan(50000)
    expect(readFileSync(join(dir, file.name)).equals(data)).toBe(true)
    expect(existsSync(join(dir, file.name + '.part'))).toBe(false)
  })

  it('una descarga larga NO se corta mientras lleguen datos (antes: 30 s para todo el archivo)', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'gf-desc-'))
    // 10 trozos con 60 ms entre ellos = 600 ms en total, con límites de 200 ms para conectar y para estar parada
    vi.stubGlobal('fetch', async () => streamed(data, 200, undefined, 60))
    await fetchVerified(file, join(dir, file.name), () => {}, { connectMs: 200, stallMs: 200, attempts: 1 })
    expect(statSync(join(dir, file.name)).size).toBe(data.length)
  })

  it('si el servidor no permite seguir, empieza de cero; un archivo que no cuadra no se usa', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'gf-desc-'))
    let call = 0
    vi.stubGlobal('fetch', async () => (++call === 1 ? streamed(data, 200, 50000) : streamed(data, 200)))
    await fetchVerified(file, join(dir, file.name), () => {}, { retryMs: 10 })
    expect(readFileSync(join(dir, file.name)).equals(data)).toBe(true)
    vi.stubGlobal('fetch', async () => streamed(Buffer.alloc(data.length, 1), 200))
    await expect(fetchVerified(file, join(dir, 'otro.bin'), () => {}, { retryMs: 10 })).rejects.toThrow(/huella/)
    expect(existsSync(join(dir, 'otro.bin'))).toBe(false)
  })

  it.runIf(process.env.GF_REAL_DOWNLOAD === '1')('de verdad: el modelo ligero desde Hugging Face', async () => {
    const dir = process.env.GF_REAL_DIR ?? mkdtempSync(join(tmpdir(), 'gf-desc-real-'))
    const m = BRAIN_MODELS['qwen3-1.7b']
    const t0 = Date.now()
    await fetchVerified(m, join(dir, m.name), (n) => {
      if (n % (100 * 1024 * 1024) < 2 * 1024 * 1024) console.log(`${Math.round(n / 1048576)} MB · ${Math.round((Date.now() - t0) / 1000)} s`)
    })
    expect(statSync(join(dir, m.name)).size).toBe(m.bytes)
    console.log(`Descargado y comprobado en ${Math.round((Date.now() - t0) / 1000)} s`)
  }, 3600000)
})
