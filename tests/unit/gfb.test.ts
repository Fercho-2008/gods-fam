import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterAll, describe, expect, it } from 'vitest'
import { parseEwb } from '@database/bible/ewb'
import { decodeGfb, encodeGfb, isGfb } from '@database/bible/gfb'
import { loadBibleFile } from '@database/bible/loadBible'
import { writeFakeEwb } from '../helpers/fakeEwb'

const dir = mkdtempSync(join(tmpdir(), 'gf-gfb-'))
afterAll(() => rmSync(dir, { recursive: true, force: true }))

describe('formato propio de Biblias (.gfb)', () => {
  const ewb = join(dir, 'p.ewb')
  writeFakeEwb(ewb, 'Biblia de Prueba', 'BPR', [{ number: 43, name: 'Juan', abbrev: 'Jn', alt: 'Jua', chapters: [['Uno.', 'Dos áé.']] }])
  const bible = parseEwb(ewb)

  it('cifra y vuelve a leer exactamente lo mismo', () => {
    const buf = encodeGfb(bible)
    expect(isGfb(buf)).toBe(true)
    expect(buf.includes(Buffer.from('Juan'))).toBe(false) // el texto no se ve a simple vista
    expect(decodeGfb(buf)).toEqual(bible)
  })

  it('rechaza un archivo modificado', () => {
    const buf = encodeGfb(bible)
    buf[buf.length - 3] ^= 0xff
    expect(() => decodeGfb(buf)).toThrow(/dañada|modificada/)
  })

  it('loadBibleFile abre .gfb y .ewb por su contenido', () => {
    const gfb = join(dir, 'p.gfb')
    writeFileSync(gfb, encodeGfb(bible))
    expect(loadBibleFile(gfb).abbrev).toBe('BPR')
    expect(loadBibleFile(ewb).books[0].verses).toHaveLength(2)
    expect(isGfb(readFileSync(ewb))).toBe(false)
  })
})
