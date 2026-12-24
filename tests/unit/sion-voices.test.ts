import { describe, expect, it } from 'vitest'
import { NATURAL_VOICES, VOICE_PYTHON, VOICE_WHEELS, allVoiceFiles, lengthFor } from '../../src/shared/sion/voices'
import { brainHostAllowed } from '../../src/shared/sion/brain'
import { ASSISTANTS } from '../../src/shared/sion/assistants'

describe('SION: voces naturales', () => {
  it('cada asistente tiene su voz fija', () => {
    expect(Object.keys(NATURAL_VOICES).sort()).toEqual(Object.keys(ASSISTANTS).sort())
    expect(NATURAL_VOICES.sion.label).toMatch(/Bruno/)
    expect(NATURAL_VOICES.shalom.label).toMatch(/claude/i)
    expect(NATURAL_VOICES.eden.speaker).toBe(1)
    expect(NATURAL_VOICES.eden.pitch).toBeGreaterThan(1)
  })

  it('todo se descarga de sitios permitidos, por https y con huella', () => {
    for (const f of allVoiceFiles()) {
      expect(brainHostAllowed(f.url), f.url).toBe(true)
      expect(f.sha256).toMatch(/^[0-9a-f]{64}$/)
      expect(f.bytes).toBeGreaterThan(1000)
    }
    expect(allVoiceFiles()).toContain(VOICE_PYTHON)
    expect(VOICE_WHEELS.some((w) => w.name.startsWith('piper_tts-1.9.2'))).toBe(true)
    // unos 280 MB en total
    const mb = allVoiceFiles().reduce((a, f) => a + f.bytes, 0) / 1e6
    expect(mb).toBeGreaterThan(250)
    expect(mb).toBeLessThan(300)
  })

  it('velocidad del asistente → duración de Piper', () => {
    expect(lengthFor(1)).toBe(1)
    expect(lengthFor(1.25)).toBe(0.8)
    expect(lengthFor(0.8)).toBe(1.25)
    expect(lengthFor(5)).toBe(0.63)
  })
})
