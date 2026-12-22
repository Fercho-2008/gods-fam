import { describe, expect, it } from 'vitest'
import { commandVocabulary, interpret, readBibleRef, readNumber } from '../../src/shared/sion/interpret'
import { isWakeCall, stripWake } from '../../src/shared/sion/assistants'

const projects = (t: string): boolean => {
  const i = interpret(t)
  return i.kind === 'project' || ('project' in i && i.project === true)
}

describe('SION · números hablados', () => {
  it('lee números en palabras y cifras', () => {
    const n = (s: string) => readNumber(s.split(' '), 0)?.value
    expect(n('uno')).toBe(1)
    expect(n('dieciseis')).toBe(16)
    expect(n('veintiocho')).toBe(28)
    expect(n('treinta y uno')).toBe(31)
    expect(n('ciento diecinueve')).toBe(119)
    expect(n('ciento cincuenta')).toBe(150)
    expect(n('23')).toBe(23)
  })
})

describe('SION · citas bíblicas', () => {
  it('reconoce libro, capítulo y versículo dichos de varias formas', () => {
    expect(readBibleRef('génesis uno uno')).toEqual({ book: 1, chapter: 1, from: 1, to: 1 })
    expect(readBibleRef('juan tres dieciséis')).toEqual({ book: 43, chapter: 3, from: 16, to: 16 })
    expect(readBibleRef('juan 3:16')).toEqual({ book: 43, chapter: 3, from: 16, to: 16 })
    expect(readBibleRef('génesis capítulo uno versículo uno')).toEqual({ book: 1, chapter: 1, from: 1, to: 1 })
    expect(readBibleRef('romanos ocho versículo veintiocho')).toEqual({ book: 45, chapter: 8, from: 28, to: 28 })
    expect(readBibleRef('romanos ocho veintiocho al treinta')).toEqual({ book: 45, chapter: 8, from: 28, to: 30 })
    expect(readBibleRef('salmo veintitrés')).toEqual({ book: 19, chapter: 23, from: null, to: null })
    expect(readBibleRef('salmos ciento diecinueve ciento cinco')).toEqual({ book: 19, chapter: 119, from: 105, to: 105 })
    expect(readBibleRef('primera de corintios trece cuatro')).toEqual({ book: 46, chapter: 13, from: 4, to: 4 })
    expect(readBibleRef('segunda timoteo tres dieciséis')).toEqual({ book: 55, chapter: 3, from: 16, to: 16 })
    expect(readBibleRef('primera juan uno nueve')).toEqual({ book: 62, chapter: 1, from: 9, to: 9 })
    expect(readBibleRef('apocalipsis veintidós veinte')).toEqual({ book: 66, chapter: 22, from: 20, to: 20 })
    expect(readBibleRef('hechos de los apóstoles dos uno')).toEqual({ book: 44, chapter: 2, from: 1, to: 1 })
  })
  it('no inventa citas', () => {
    expect(readBibleRef('santo por siempre')).toBeNull()
    expect(readBibleRef('génesis')).toBeNull()
    expect(readBibleRef('juan doscientos uno')).toBeNull()
  })
})

describe('SION · preparar no es proyectar (regla absoluta)', () => {
  it('preparar, buscar y navegar NUNCA proyectan', () => {
    for (const t of ['pon génesis uno uno', 'busca romanos ocho veintiocho', 'prepara la canción santo por siempre', 'busca la canción grande es tu fidelidad', 'siguiente diapositiva', 'anterior diapositiva', 'quiero génesis capítulo uno versículo uno', 'busca salmo veintitrés', 'génesis uno uno', 'ahora el veintinueve', 'busca el vídeo anuncios']) {
      expect(projects(t), t).toBe(false)
    }
  })
  it('las órdenes explícitas sí proyectan', () => {
    for (const t of ['proyecta', 'ponlo en directo', 'mándalo a pantalla', 'muéstralo', 'proyecta romanos ocho veintiocho', 'proyecta la canción santo por siempre', 'proyecta génesis uno uno']) {
      expect(projects(t), t).toBe(true)
    }
  })
  it('«proyecta Romanos 8:28» lleva la cita', () => {
    expect(interpret('proyecta romanos ocho veintiocho')).toEqual({ kind: 'bible', ref: { book: 45, chapter: 8, from: 28, to: 28 }, translation: undefined, project: true })
  })
})

describe('SION · órdenes', () => {
  it('pantalla, vídeo, estado y respuestas', () => {
    expect(interpret('pantalla negra')).toEqual({ kind: 'screen', mode: 'black' })
    expect(interpret('pantalla blanca')).toEqual({ kind: 'screen', mode: 'white' })
    expect(interpret('muestra el logo')).toEqual({ kind: 'screen', mode: 'logo' })
    expect(interpret('limpia la pantalla')).toEqual({ kind: 'screen', mode: 'clear' })
    expect(interpret('pausa el vídeo')).toEqual({ kind: 'video', action: 'pause' })
    expect(interpret('qué hay preparado')).toEqual({ kind: 'status', what: 'prepared' })
    expect(interpret('qué se está proyectando')).toEqual({ kind: 'status', what: 'live' })
    expect(interpret('sí')).toEqual({ kind: 'yes' })
    expect(interpret('no gracias')).toEqual({ kind: 'no' })
    expect(interpret('la segunda')).toEqual({ kind: 'choose', index: 2 })
    expect(interpret('ahora el veintinueve')).toEqual({ kind: 'verse', verse: 29 })
    expect(interpret('el capítulo cinco')).toEqual({ kind: 'chapter', chapter: 5 })
  })
  it('canciones, medios y traducción', () => {
    expect(interpret('busca la canción santo por siempre')).toEqual({ kind: 'named', query: 'santo por siempre', hint: 'song', project: false })
    expect(interpret('busca santo por siempre')).toEqual({ kind: 'named', query: 'santo por siempre', project: false })
    expect(interpret('pon el vídeo de anuncios')).toEqual({ kind: 'named', query: 'anuncios', hint: 'video', project: false })
    expect(interpret('pon juan tres dieciséis en la nvi')).toMatchObject({ kind: 'bible', translation: 'NVI', project: false })
  })
  it('frases libres de pantalla: claras se hacen, dudosas se preguntan', () => {
    expect(interpret('pasa a blanco')).toEqual({ kind: 'screen', mode: 'white' })
    expect(interpret('cambia a negro')).toEqual({ kind: 'screen', mode: 'black' })
    expect(interpret('ponme el negro')).toEqual({ kind: 'screen', mode: 'black' })
    expect(interpret('cambia la pantalla a logo')).toEqual({ kind: 'screen', mode: 'logo' })
    expect(interpret('vete a negro ya')).toEqual({ kind: 'screen', mode: 'black' })
    expect(interpret('pasa a la siguiente')).toEqual({ kind: 'next' })
    expect(interpret('vuelve a la anterior')).toEqual({ kind: 'prev' })
    expect(interpret('creo que deberíamos dejar la pantalla un poco más oscura')).toMatchObject({ kind: 'maybe', intent: { kind: 'screen', mode: 'black' } })
    expect(interpret('negro o blanco').kind).toBe('unknown')
    expect(interpret('pon la canción blanco como la nieve')).toEqual({ kind: 'named', query: 'blanco como la nieve', hint: 'song', project: false })
  })
  it('lo que no entiende no hace nada', () => {
    expect(interpret('y entonces el señor les dijo a sus discípulos que fueran').kind).toBe('unknown')
    expect(interpret('').kind).toBe('unknown')
  })
})

describe('SION · activación', () => {
  it('«oye» obligatorio delante', () => {
    expect(isWakeCall('oye sión')).toBe(true)
    expect(isWakeCall('oye shalom')).toBe(true)
    expect(isWakeCall('oye edén [unk] [unk]')).toBe(true)
    expect(isWakeCall('sión')).toBe(false)
    expect(isWakeCall('oye canción')).toBe(false)
    expect(isWakeCall('el salón de la iglesia')).toBe(false)
  })
  it('quita la llamada de la orden', () => {
    expect(stripWake('oye sión pon génesis uno uno')).toBe('pon génesis uno uno')
    expect(stripWake('oye sí on proyecta')).toBe('proyecta')
    expect(stripWake('oye edén')).toBe('')
  })
})

describe('SION · vocabulario ampliado y contenido por nombre', () => {
  it('cámaras y fuentes por su nombre (preparar)', () => {
    expect(interpret('pon la cámara uno')).toEqual({ kind: 'named', query: 'uno', hint: 'camera', project: false })
    expect(interpret('enséñame la fuente obs')).toEqual({ kind: 'named', query: 'obs', hint: 'camera', project: false })
    expect(interpret('la cámara del púlpito')).toEqual({ kind: 'named', query: 'púlpito'.normalize('NFD').replace(/[\u0300-\u036f]/g, ''), hint: 'camera', project: false })
  })
  it('proyectar solo con orden expresa, también al final de la frase', () => {
    expect(interpret('proyecta la cámara dos')).toEqual({ kind: 'named', query: 'dos', hint: 'camera', project: true })
    expect(interpret('pon el vídeo bienvenida en pantalla')).toEqual({ kind: 'named', query: 'bienvenida', hint: 'video', project: true })
    expect(interpret('pon génesis uno uno en directo')).toMatchObject({ kind: 'bible', project: true })
    expect(interpret('muéstrame la imagen anuncios')).toEqual({ kind: 'named', query: 'anuncios', hint: 'image', project: false })
  })
  it('«proyecta lo» separado por el reconocimiento se entiende como «proyéctalo»', () => {
    expect(interpret('proyecta lo')).toEqual({ kind: 'project' })
    expect(interpret('pon la canción santo')).toEqual({ kind: 'named', query: 'santo', hint: 'song', project: false })
  })
  it('más formas de decir las órdenes', () => {
    expect(interpret('quita eso')).toEqual({ kind: 'screen', mode: 'clear' })
    expect(interpret('apaga la pantalla')).toEqual({ kind: 'screen', mode: 'black' })
    expect(interpret('avanza')).toEqual({ kind: 'next' })
    expect(interpret('la próxima')).toEqual({ kind: 'next' })
    expect(interpret('retrocede')).toEqual({ kind: 'prev' })
    expect(interpret('reanuda')).toEqual({ kind: 'video', action: 'play' })
    expect(interpret('congela el vídeo')).toEqual({ kind: 'video', action: 'pause' })
  })
  it('vocabulario guiado: órdenes, números, libros y nombres reales, sin repetir', () => {
    const v = commandVocabulary(['Cámara Púlpito', 'Santo por siempre'])
    for (const w of ['proyecta', 'cámara', 'génesis', 'veintitrés', 'púlpito', 'santo']) expect(v).toContain(w)
    expect(new Set(v).size).toBe(v.length)
  })
})
describe('SION · diapositiva concreta y orden dicha de un tirón', () => {
  it('ir a una diapositiva (preparar) o proyectarla', () => {
    expect(interpret('proyecta la segunda diapositiva')).toEqual({ kind: 'slide', index: 2, project: true })
    expect(interpret('ve a la diapositiva cinco')).toEqual({ kind: 'slide', index: 5, project: false })
    expect(interpret('la última estrofa en pantalla')).toEqual({ kind: 'slide', index: -1, project: true })
    expect(interpret('diapositiva número tres')).toEqual({ kind: 'slide', index: 3, project: false })
    expect(interpret('pon la tercera diapositiva en directo')).toEqual({ kind: 'slide', index: 3, project: true })
  })
  it('«oye sion pasa a blanco» de un tirón', () => {
    expect(isWakeCall('oye sión pasa a blanco')).toBe(true)
    expect(interpret(stripWake('oye sión pasa a blanco'))).toEqual({ kind: 'screen', mode: 'white' })
  })
})

describe('SION · cambiar de asistente', () => {
  it('«quiero cambiar a shalom», «pásame con edén», «cambia a sion»', () => {
    expect(interpret('quiero cambiar a shalom')).toEqual({ kind: 'assistant', id: 'shalom' })
    expect(interpret('pásame con edén')).toEqual({ kind: 'assistant', id: 'eden' })
    expect(interpret('cambia a sion')).toEqual({ kind: 'assistant', id: 'sion' })
    expect(interpret('quiero hablar con el asistente sión')).toEqual({ kind: 'assistant', id: 'sion' })
  })
  it('no confunde «pasa a blanco» ni el contenido con un asistente', () => {
    expect(interpret('pasa a blanco')).toEqual({ kind: 'screen', mode: 'white' })
    expect(interpret('pon santo por siempre')).toMatchObject({ kind: 'named' })
  })
})

describe('SION · traducción y canción nueva', () => {
  it('cambiar de traducción', () => {
    expect(interpret('cambia a la nvi')).toEqual({ kind: 'translation', name: 'NVI' })
    expect(interpret('pon la reina valera')).toEqual({ kind: 'translation', name: 'RVR' })
    expect(interpret('cambia de traducción a la nueva traducción viviente')).toEqual({ kind: 'translation', name: 'NTV' })
    expect(interpret('usa la dios habla hoy')).toEqual({ kind: 'translation', name: 'DHH' })
    expect(interpret('génesis uno uno en la nvi')).toMatchObject({ kind: 'bible', translation: 'NVI' })
  })
  it('crear canción nueva', () => {
    expect(interpret('crea una canción nueva llamada dios es fiel')).toEqual({ kind: 'newSong', title: 'dios es fiel' })
    expect(interpret('nueva canción gracia sublime')).toEqual({ kind: 'newSong', title: 'gracia sublime' })
    expect(interpret('crear canción')).toEqual({ kind: 'newSong', title: '' })
    expect(interpret('pon la canción santo')).toMatchObject({ kind: 'named', hint: 'song' })
  })
})
