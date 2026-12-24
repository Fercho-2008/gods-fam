import { describe, expect, it } from 'vitest'
import { BRAIN_RUNTIME, BRAIN_RUNTIME_GPU, brainHostAllowed, pickProfile, runtimeFor } from '../../src/shared/sion/brain'

describe('el cerebro usa la tarjeta gráfica cuando es potente', () => {
  it('PC de la iglesia (RTX 2060, 6 GB, 16 GB de RAM): cerebro completo en la tarjeta (motor Vulkan)', () => {
    const p = pickProfile({ cores: 8, totalMemMb: 16300, gpuName: 'NVIDIA GeForce RTX 2060', gpuMemMb: 6144 })
    expect(p.model).toBe('qwen3-4b')
    expect(p.gpu).toBe(true)
    expect(runtimeFor(p)).toBe(BRAIN_RUNTIME_GPU)
  })

  it('PC de pruebas (GeForce 940M, 2 GB): cerebro ligero en el procesador, como hasta ahora', () => {
    const p = pickProfile({ cores: 8, totalMemMb: 16300, gpuName: 'NVIDIA GeForce 940M', gpuMemMb: 2048 })
    expect(p.model).toBe('qwen3-1.7b')
    expect(p.gpu).toBeFalsy()
    expect(runtimeFor(p)).toBe(BRAIN_RUNTIME)
  })

  it('sin tarjeta NVIDIA: procesador', () => {
    expect(runtimeFor(pickProfile({ cores: 4, totalMemMb: 8000 }))).toBe(BRAIN_RUNTIME)
  })

  it('el motor de la tarjeta viene de la misma fuente permitida y con huella', () => {
    expect(brainHostAllowed(BRAIN_RUNTIME_GPU.url)).toBe(true)
    expect(BRAIN_RUNTIME_GPU.sha256).toMatch(/^[0-9a-f]{64}$/)
    expect(BRAIN_RUNTIME_GPU.version).not.toBe(BRAIN_RUNTIME.version) // carpeta propia: no pisa el motor de procesador
  })
})
