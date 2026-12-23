import { describe, expect, it } from 'vitest'
import { interpret } from '../../src/shared/sion/interpret'

describe('SION: órdenes del servicio', () => {
  it('añadir una o varias cosas al servicio abierto', () => {
    expect(interpret('añade la canción sublime gracia al servicio')).toMatchObject({ kind: 'serviceAdd', items: [{ kind: 'named', hint: 'song', query: 'sublime gracia' }] })
    const v = interpret('añade al servicio la canción sublime gracia, la canción cuán grande es él y juan 3 16')
    expect(v.kind).toBe('serviceAdd')
    if (v.kind === 'serviceAdd') {
      expect(v.items).toHaveLength(3)
      expect(v.items[2]).toMatchObject({ kind: 'bible', ref: { book: 43, chapter: 3, from: 16 } })
    }
    expect(interpret('mete el vídeo bautismo en el servicio')).toMatchObject({ kind: 'serviceAdd', items: [{ hint: 'video' }] })
  })

  it('quitar del servicio', () => {
    expect(interpret('borra eso del servicio')).toEqual({ kind: 'serviceRemove', query: '' })
    expect(interpret('quita la canción sublime gracia del servicio')).toEqual({ kind: 'serviceRemove', query: 'cancion sublime gracia' })
  })

  it('qué hay en el servicio', () => {
    expect(interpret('qué hay en el servicio')).toEqual({ kind: 'serviceList' })
    expect(interpret('léeme el servicio de hoy')).toEqual({ kind: 'serviceList' })
  })

  it('fondos, avisos, reloj, temporizador y CHECK', () => {
    expect(interpret('pon de fondo montañas')).toEqual({ kind: 'background', query: 'montanas', target: 'both' })
    expect(interpret('cambia el fondo a cruz para la biblia')).toEqual({ kind: 'background', query: 'cruz', target: 'bible' })
    expect(interpret('quita el fondo de las canciones')).toEqual({ kind: 'background', query: '', target: 'song' })
    expect(interpret('pon el aviso el coche rojo tiene las luces encendidas')).toEqual({ kind: 'alert', text: 'el coche rojo tiene las luces encendidas' })
    expect(interpret('quita el aviso')).toEqual({ kind: 'alert', text: '' })
    expect(interpret('pon el reloj')).toEqual({ kind: 'clock', on: true })
    expect(interpret('quita el reloj')).toEqual({ kind: 'clock', on: false })
    expect(interpret('haz el check')).toEqual({ kind: 'check' })
    expect(interpret('comprueba todo')).toEqual({ kind: 'check' })
    expect(interpret('pon el temporizador cinco minutos')).toMatchObject({ kind: 'named', hint: 'timer', query: 'cinco minutos' })
  })

  it('no rompe órdenes de siempre', () => {
    expect(interpret('borra')).toMatchObject({ kind: 'screen', mode: 'clear' })
    expect(interpret('pon la canción sublime gracia')).toMatchObject({ kind: 'named', hint: 'song' })
    expect(interpret('proyecta juan 3 16')).toMatchObject({ kind: 'bible', project: true })
  })
})
