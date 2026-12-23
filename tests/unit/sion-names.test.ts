import { describe, expect, it } from 'vitest'
import { nameScore, soundKey } from '../../src/shared/sion/names'
import { interpret } from '../../src/shared/sion/interpret'

/** Nombres reales de fuentes que aparecen en la lista de dispositivos de Windows. */
const FEEDS = ['Chicony USB 2.0 Camera', 'OBS Virtual Camera', 'Cámara 1', 'Capturadora HDMI', 'NVIDIA Broadcast', 'Canon EOS Webcam Utility']
const SONGS = ['Santo por siempre', 'Amanece en Tu presencia', 'Familia de Dios', 'Corto']
const best = (q: string, pool = [...FEEDS, ...SONGS]): string => pool.map((t) => ({ t, s: nameScore(q, t) })).sort((a, b) => b.s - a.s)[0].t

describe('SION: fuentes por su nombre (también nombres que no son españoles)', () => {
  it('cómo suena', () => {
    expect(soundKey('Chicony')).toBe(soundKey('chiconi'))
    expect(soundKey('cámara')).toBe('kamara')
  })
  it('encuentra cada fuente aunque se oiga mal', () => {
    expect(best('chico ni')).toBe('Chicony USB 2.0 Camera')
    expect(best('chiconi')).toBe('Chicony USB 2.0 Camera')
    expect(best('la chicony')).toBe('Chicony USB 2.0 Camera')
    expect(best('u ese be')).toBe('Chicony USB 2.0 Camera')
    expect(best('o be ese')).toBe('OBS Virtual Camera')
    expect(best('obs')).toBe('OBS Virtual Camera')
    expect(best('cámara uno')).toBe('Cámara 1')
    expect(best('capturadora')).toBe('Capturadora HDMI')
    expect(best('envidia')).toBe('NVIDIA Broadcast')
    expect(best('canon')).toBe('Canon EOS Webcam Utility')
  })
  it('las puntuaciones son suficientes para aceptarse (≥ 0,5)', () => {
    for (const [q, t] of [['chico ni', FEEDS[0]], ['u ese be', FEEDS[0]], ['envidia', FEEDS[4]], ['canon', FEEDS[5]]]) expect(nameScore(q, t)).toBeGreaterThanOrEqual(0.5)
  })
  it('no confunde canciones con fuentes', () => {
    expect(best('santo por siempre')).toBe('Santo por siempre')
    expect(best('familia de dios')).toBe('Familia de Dios')
    for (const f of FEEDS) expect(nameScore('santo por siempre', f)).toBeLessThan(0.5)
    for (const s of SONGS) expect(nameScore('chico ni', s)).toBeLessThan(0.5)
  })
  it('órdenes de preparar y proyectar fuentes', () => {
    expect(interpret('prepara la cámara chicony')).toMatchObject({ kind: 'named', hint: 'camera', project: false })
    expect(interpret('proyecta la fuente obs')).toMatchObject({ kind: 'named', hint: 'camera', project: true })
    expect(interpret('pon la capturadora en pantalla')).toMatchObject({ kind: 'named', project: true })
    expect(interpret('proyecta la cámara')).toMatchObject({ kind: 'named', hint: 'camera', query: '', project: true })
  })
})
