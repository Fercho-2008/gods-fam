import { mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'
import { openDatabase } from '../../src/database'
import { AlertTracker, buildVocab, checkItemKey, lyricsIssues, replaceWord, spellingIssues, type MonitorReading } from '../../src/shared/check'
import { runMainChecks } from '../../src/main/check/runCheck'

const R = (p: Partial<MonitorReading>): MonitorReading => ({ cpuUse: 10, cpuTemp: null, cpuTempSource: null, gpuUse: null, gpuTemp: null, gpuName: null, ramUse: 40, lagMs: 0, droppedPct: null, ...p })
const T = { cpuMax: 90, gpuMax: 95, cpuTempMax: 90, gpuTempMax: 87, dropMax: 10, sustainSec: 30 }

describe('GOD\'S FAM CHECK: letra', () => {
  it('canción sin letra, secciones vacías, diapositivas largas y orden con secciones que no existen', () => {
    expect(lyricsIssues('A', '[Coro]\n\n')[0]).toMatchObject({ level: 'error', title: '«A» no tiene letra' })
    const r = lyricsIssues('B', '[Verso 1]\nuno\n\n[Coro]\n\n[Verso 2]\n' + Array(10).fill('línea').join('\n'), 'Verso 1, Puente')
    expect(r.map((i) => i.title)).toEqual(['«B» tiene secciones vacías', '«B»: una diapositiva tiene demasiado texto', '«B»: el orden de proyección nombra secciones que no existen'])
    expect(r[0].detail).toBe('Coro')
    expect(lyricsIssues('C', 'Santo, santo, santo\nSeñor omnipotente')).toEqual([])
  })
})

describe('GOD\'S FAM CHECK: ortografía sin Internet', () => {
  const v = buildVocab(['En el principio creó Dios los cielos y la tierra. Mi corazón te alaba, Señor, con canción nueva.'])
  it('sugiere la tilde que falta y la letra cambiada; respeta lo conocido', () => {
    const bad = spellingIssues('Mi corazon te alava Señor', v, new Set())
    expect(bad).toEqual([{ word: 'corazon', suggestion: 'corazón' }, { word: 'alava', suggestion: 'alaba' }])
    expect(spellingIssues('Mi corazon', v, new Set(['corazon']))).toEqual([])
    // palabras desconocidas sin parecido: no se avisa (evita falsos avisos con nombres propios)
    expect(spellingIssues('Maranatha xyzzyq', v, new Set())).toEqual([])
  })
})

describe('GOD\'S FAM CHECK: avisos del equipo', () => {
  it('un pico no avisa; un valor alto mantenido sí; se retira al bajar', () => {
    const a = new AlertTracker()
    expect(a.update(R({ cpuUse: 99 }), T, 0)).toEqual([])
    expect(a.update(R({ cpuUse: 20 }), T, 5_000)).toEqual([])
    a.update(R({ cpuUse: 97 }), T, 10_000)
    expect(a.update(R({ cpuUse: 97 }), T, 35_000)).toEqual([])
    const on = a.update(R({ cpuUse: 97 }), T, 41_000)
    expect(on.map((x) => x.key)).toEqual(['cpuUse'])
    // por debajo del límite pero dentro del margen: sigue
    expect(a.update(R({ cpuUse: 86 }), T, 46_000)).toHaveLength(1)
    a.update(R({ cpuUse: 30 }), T, 50_000)
    expect(a.update(R({ cpuUse: 30 }), T, 61_000)).toEqual([])
  })
  it('sin medida (null) nunca avisa', () => {
    const a = new AlertTracker()
    a.update(R({ cpuTemp: null }), T, 0)
    expect(a.update(R({ cpuTemp: null }), T, 99_000)).toEqual([])
  })
})

describe('GOD\'S FAM CHECK: comprobación del servicio (solo lee)', () => {
  it('canción borrada, archivo que falta, duplicados y una sola pantalla', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'gf-check-'))
    const a = join(dir, 'a.jpg')
    const b = join(dir, 'b.jpg')
    writeFileSync(a, 'misma imagen')
    writeFileSync(b, 'misma imagen')
    const d = openDatabase(':memory:', '')
    const svc = d.services.create('Culto')
    d.settings.update({ service: { currentServiceId: svc.id } })
    d.services.addItem(svc.id, { kind: 'song', refId: 'borrada', title: 'Borrada' })
    const [ma] = d.media.add([a, b, join(dir, 'no-esta.mp4')], 'backgrounds')
    d.settings.update({ projection: { songBackgroundId: d.media.list().find((m) => m.name === 'no-esta')!.id } })
    const before = JSON.stringify([d.services.get(svc.id), d.media.list(), d.settings.get()])
    const r = await runMainChecks({ data: d, dbFile: ':memory:', displays: [{ id: 1, label: 'Portátil', bounds: { x: 0, y: 0, width: 1366, height: 768 }, scaleFactor: 1, isPrimary: true, refreshRate: 60 }], output: { open: false, displayId: null, displayLabel: null, windowed: false }, gpu: {} })
    const titles = r.items.map((i) => `${i.level}: ${i.title}`)
    expect(titles).toContain('error: La canción «Borrada» ya no existe')
    expect(titles).toContain('error: No se encuentra «no-esta»')
    expect(titles).toContain('tip: Archivo repetido 2 veces')
    expect(titles).toContain('warning: Solo se detecta una pantalla')
    expect(ma.name).toBe('a')
    // no ha cambiado nada
    expect(JSON.stringify([d.services.get(svc.id), d.media.list(), d.settings.get()])).toBe(before)
  })
})

describe('corrector de canciones y avisos ocultos', () => {
  it('cambia la palabra entera respetando mayúsculas', () => {
    expect(replaceWord('Corazon mío, mi corazon. CORAZON. corazones', 'corazon', 'corazón')).toBe('Corazón mío, mi corazón. CORAZÓN. corazones')
  })
  it('clave estable para ocultar un aviso', () => {
    expect(checkItemKey({ area: 'bible', title: 'NVIS incompleta' })).toBe('item:bible|NVIS incompleta')
  })
})
