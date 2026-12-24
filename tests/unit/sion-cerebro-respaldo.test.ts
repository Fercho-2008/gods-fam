import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { afterEach, describe, expect, it } from 'vitest'
import { SionBrain } from '../../src/main/sion/brain'
import { BRAIN_MODELS, BRAIN_RUNTIME, BRAIN_RUNTIME_GPU, pickProfile } from '../../src/shared/sion/brain'

// motor falso: where.exe con argumentos raros se cierra al momento (como una tarjeta que no arranca)
const FAKE = 'C:\\Windows\\System32\\where.exe'
const dirs: string[] = []
afterEach(() => dirs.splice(0).forEach((d) => rmSync(d, { recursive: true, force: true })))

describe.skipIf(process.platform !== 'win32' || !existsSync(FAKE))('cerebro: si la tarjeta gráfica falla, pasa al procesador', () => {
  it('lo intenta en el procesador, lo dice y lo recuerda para la próxima vez', async () => {
    const dir = mkdtempSync(join(tmpdir(), 'gf-brain-'))
    dirs.push(dir)
    for (const rt of [BRAIN_RUNTIME, BRAIN_RUNTIME_GPU]) {
      mkdirSync(join(dir, rt.version), { recursive: true })
      copyFileSync(FAKE, join(dir, rt.version, rt.exe))
    }
    writeFileSync(join(dir, BRAIN_MODELS['qwen3-4b'].name), '')
    const logs: string[] = []
    const log = { info: (m: string) => logs.push(m), warn: (m: string) => logs.push(m), error: (m: string) => logs.push(m) }
    const b = new SionBrain(dir, log as never, () => {})
    const fuerte = pickProfile({ cores: 8, totalMemMb: 16000, gpuName: 'NVIDIA GeForce RTX 2060', gpuMemMb: 6144 })
    expect(fuerte.gpu).toBe(true)
    ;(b as unknown as { profile: unknown }).profile = fuerte
    await expect((b as unknown as { start: () => Promise<void> }).start()).rejects.toThrow()
    expect(logs.some((l) => /tarjeta gráfica falló/.test(l))).toBe(true)
    expect(existsSync(join(dir, 'gpu-failed.json'))).toBe(true)
    const st = await b.getStatus()
    expect(st.why).toMatch(/va en el procesador/)
    expect(st.why).not.toMatch(/en la tarjeta gráfica/)
    // otra vez (nuevo arranque del programa): ya no prueba la tarjeta
    const b2 = new SionBrain(dir, log as never, () => {})
    ;(b2 as unknown as { profile: null; ensureProfile: () => Promise<{ gpu?: boolean }> }).profile = null
    expect((b2 as unknown as { gpuOff: boolean }).gpuOff).toBe(true)
  }, 20000)
})
