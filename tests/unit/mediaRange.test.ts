import { describe, expect, it, vi } from 'vitest'

vi.mock('electron', () => ({ protocol: {} }))
const { parseRange } = await import('../../src/main/mediaProtocol')

describe('trozos de archivo para los vídeos (Range)', () => {
  it('inicio-fin, desde un punto hasta el final y los últimos bytes', () => {
    expect(parseRange('bytes=0-9', 100)).toEqual({ start: 0, end: 9 })
    expect(parseRange('bytes=50-', 100)).toEqual({ start: 50, end: 99 })
    expect(parseRange('bytes=-10', 100)).toEqual({ start: 90, end: 99 })
    expect(parseRange('bytes=90-500', 100)).toEqual({ start: 90, end: 99 })
  })
  it('rangos imposibles no se sirven', () => {
    expect(parseRange('bytes=200-', 100)).toBeNull()
    expect(parseRange('bytes=-', 100)).toBeNull()
    expect(parseRange('elementos=1-2', 100)).toBeNull()
  })
})
