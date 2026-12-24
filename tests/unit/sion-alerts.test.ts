import { describe, expect, it } from 'vitest'
import { AlertTracker, ALERT_TEXT } from '../../src/shared/sion/alerts'

describe('SION: avisos hablados', () => {
  it('temporizador: avisa una vez por marcha al entrar en los últimos 10 s', () => {
    const a = new AlertTracker()
    expect(a.check({ timer: { key: '1', final: false }, video: null })).toEqual([])
    expect(a.check({ timer: { key: '1', final: true }, video: null })).toEqual([ALERT_TEXT.timer])
    expect(a.check({ timer: { key: '1', final: true }, video: null })).toEqual([])
    // vuelto a empezar = otra marcha
    expect(a.check({ timer: { key: '2', final: true }, video: null })).toEqual([ALERT_TEXT.timer])
  })

  it('vídeo: avisa a 10 s del final, una vez, y no en vídeos cortos', () => {
    const a = new AlertTracker()
    expect(a.check({ timer: null, video: { key: 'v', left: 30, duration: 120 } })).toEqual([])
    expect(a.check({ timer: null, video: { key: 'v', left: 9.5, duration: 120 } })).toEqual([ALERT_TEXT.video])
    expect(a.check({ timer: null, video: { key: 'v', left: 8, duration: 120 } })).toEqual([])
    expect(a.check({ timer: null, video: { key: 'corto', left: 5, duration: 15 } })).toEqual([])
  })

  it('cámara', () => {
    expect(ALERT_TEXT.camera('Canon XA40')).toBe('Se ha desconectado la cámara Canon XA40.')
  })
})
