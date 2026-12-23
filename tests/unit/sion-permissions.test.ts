import { describe, expect, it } from 'vitest'
import { interpret } from '../../src/shared/sion/interpret'
import { guardBrainIntent } from '../../src/shared/sion/permissions'

describe('SION: permisos del modo avanzado', () => {
  it('no proyecta si el usuario no lo pidió: lo deja preparado', () => {
    const i = interpret('proyecta la canción sublime gracia')
    expect(guardBrainIntent(i, 'quiero cantar sublime gracia')).toMatchObject({ kind: 'named', project: false })
    expect(guardBrainIntent(i, 'sácala en pantalla')).toMatchObject({ kind: 'named', project: true })
  })

  it('lo delicado sin pedirlo se pregunta', () => {
    expect(guardBrainIntent({ kind: 'screen', mode: 'black' }, 'vamos a orar')).toMatchObject({ kind: 'maybe', question: '¿Pongo la pantalla en negro?' })
    expect(guardBrainIntent({ kind: 'screen', mode: 'black' }, 'pon todo en negro')).toEqual({ kind: 'screen', mode: 'black' })
    expect(guardBrainIntent({ kind: 'serviceRemove', query: '' }, 'esa no la vamos a cantar')).toMatchObject({ kind: 'maybe' })
    expect(guardBrainIntent({ kind: 'serviceRemove', query: '' }, 'quítala')).toEqual({ kind: 'serviceRemove', query: '' })
    expect(guardBrainIntent({ kind: 'disable' }, 'gracias por todo')).toMatchObject({ kind: 'maybe', question: '¿Quiere que me desactive?' })
    expect(guardBrainIntent({ kind: 'background', query: 'cruz', target: 'both' }, 'algo más bonito detrás')).toMatchObject({ kind: 'maybe' })
    expect(guardBrainIntent({ kind: 'alert', text: 'hola' }, 'diles hola a todos')).toMatchObject({ kind: 'maybe' })
  })

  it('lo inofensivo pasa directo', () => {
    expect(guardBrainIntent({ kind: 'next' }, 'la que viene')).toEqual({ kind: 'next' })
    expect(guardBrainIntent({ kind: 'serviceList' }, 'qué tenemos hoy')).toEqual({ kind: 'serviceList' })
  })
})

describe('SION: memoria duradera', () => {
  it('entiende recordar, preguntar y olvidar', () => {
    expect(interpret('Recuerda que el pastor se llama Andrés')).toEqual({ kind: 'memAdd', text: 'el pastor se llama Andrés' })
    expect(interpret('apunta que los jueves hay ensayo')).toEqual({ kind: 'memAdd', text: 'los jueves hay ensayo' })
    expect(interpret('¿qué recuerdas?')).toEqual({ kind: 'memList' })
    expect(interpret('olvida lo del pastor')).toEqual({ kind: 'memForget', query: 'pastor' })
  })
  it('lo que el cerebro note por su cuenta se pregunta antes de guardarlo', () => {
    expect(guardBrainIntent({ kind: 'memAdd', text: 'le gusta Tahoma' }, 'me gusta mucho la Tahoma')).toMatchObject({ kind: 'maybe' })
    expect(guardBrainIntent({ kind: 'memAdd', text: 'le gusta Tahoma' }, 'acuérdate de que me gusta Tahoma')).toMatchObject({ kind: 'memAdd' })
  })
})
