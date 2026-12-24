/**
 * Preparar el servicio con el cerebro (modo avanzado). Sin cerebro: cómo se leen sus herramientas.
 * Con GF_BRAIN_URL=http://127.0.0.1:PUERTO (un llama-server con el modelo de SION): frases libres del usuario de verdad.
 */
import { describe, expect, it } from 'vitest'
import { fixSteps, moveIndex, parsePrepAnswer, prepQuick, PREP_TOOLS, prepSystemPrompt, prepUserMessage, stepsFromCalls, type PrepContext, type PrepStep } from '../../src/shared/sion/prepare'

describe('Preparar con el cerebro: lectura de herramientas', () => {
  it('convierte las herramientas en pasos', () => {
    expect(stepsFromCalls([
      { name: 'anadir', args: { titulos: ['Sublime gracia'] } },
      { name: 'mover', args: { titulo: 'Sublime gracia', posicion: 'primero' } },
      { name: 'mover', args: { titulo: 'X', posicion: '3' } },
      { name: 'quitar', args: { titulo: 'Renuévame' } },
      { name: 'esperar', args: {} },
      { name: 'responder', args: { texto: 'Tiene tres canciones.' } },
      { name: 'inventada', args: {} }
    ])).toEqual([
      { type: 'add', titles: ['Sublime gracia'] },
      { type: 'move', title: 'Sublime gracia', position: 'first' },
      { type: 'move', title: 'X', position: 3 },
      { type: 'remove', title: 'Renuévame' },
      { type: 'wait' },
      { type: 'answer', text: 'Tiene tres canciones.' }
    ])
    // revisión con las palabras dichas
    const c0 = { stage: 0 as const, question: '', service: ['A', 'B'], options: ['Santo por siempre', 'Way Maker'] }
    expect(fixSteps('mejor quita la última', [{ type: 'move', title: 'B', position: 'last' }], c0)).toEqual([{ type: 'remove', title: 'B' }])
    expect(fixSteps('añade way maker al principio', [{ type: 'add', titles: ['Way Maker'] }], c0)).toContainEqual({ type: 'move', title: 'Way Maker', position: 'first' })
    expect(fixSteps('la de santo por siempre y después way maker', [{ type: 'list', what: 'options' }], c0)).toEqual([{ type: 'add', titles: ['Santo por siempre', 'Way Maker'] }])
    expect(moveIndex(4, 3, 'first')).toBe(0)
    expect(moveIndex(4, 0, 'last')).toBe(3)
    expect(moveIndex(4, 0, 9)).toBe(3)
  })
  it('«sí» a secas ya no se toma como título (antes: «no encuentro la fuente sí»)', () => {
    expect(parsePrepAnswer('sí')).toEqual({ type: 'which' })
    expect(parsePrepAnswer('vale')).toEqual({ type: 'which' })
    expect(parsePrepAnswer('sí, la cámara principal').type).toBe('items')
  })
})

const URL_ = process.env.GF_BRAIN_URL
const ctx = (stage: 0 | 1 | 2, service: string[] = [], last?: string): PrepContext => ({
  stage,
  question: stage === 0 ? '¿Qué canciones añado?' : stage === 1 ? '¿Añado alguna cámara o fuente? Tiene: Cámara principal y Púlpito.' : '¿Algún vídeo o imagen?',
  service,
  options: stage === 0 ? ['Sublime gracia', 'Renuévame', 'Cuán grande es Él', 'Santo por siempre', 'Way Maker'] : stage === 1 ? ['Cámara principal', 'Púlpito'] : ['Bienvenida', 'Anuncios'],
  last
})
async function think(text: string, c: PrepContext): Promise<PrepStep[]> {
  const quick = prepQuick(text)
  if (quick) {
    console.log(`(regla) «${text}» → ${JSON.stringify(quick)}`)
    return quick
  }
  const t0 = Date.now()
  const r = await fetch(`${URL_}/v1/chat/completions`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ messages: [{ role: 'system', content: prepSystemPrompt() }, { role: 'user', content: prepUserMessage(c, text) }], tools: PREP_TOOLS, max_tokens: 240, temperature: 0.25, top_p: 0.9, chat_template_kwargs: { enable_thinking: false } })
  })
  const j = (await r.json()) as { choices: { message: { tool_calls?: { function: { name: string; arguments: string } }[]; content?: string } }[] }
  const m = j.choices[0].message
  const steps = fixSteps(text, stepsFromCalls((m.tool_calls ?? []).map((t) => ({ name: t.function.name, args: JSON.parse(t.function.arguments || '{}') as Record<string, unknown> }))), c)
  console.log(`(${((Date.now() - t0) / 1000).toFixed(1)} s) «${text}» → ${JSON.stringify(steps)}${steps.length ? '' : ' · texto: ' + (m.content ?? '').slice(0, 120)}`)
  return steps
}

describe.runIf(!!URL_)('Preparar con el cerebro de verdad', () => {
  const cases: [string, PrepContext, (s: PrepStep[]) => boolean][] = [
    ['déjame pensar', ctx(0), (s) => s.some((x) => x.type === 'wait')],
    ['espera un momento que lo miro', ctx(0), (s) => s.some((x) => x.type === 'wait')],
    ['pon sublime gracia y renuévame', ctx(0), (s) => s.some((x) => x.type === 'add' && x.titles.length >= 2)],
    ['pon esta primero', ctx(0, ['Renuévame', 'Sublime gracia'], 'Sublime gracia'), (s) => s.some((x) => x.type === 'move' && x.position === 'first')],
    ['quita renuévame', ctx(0, ['Renuévame', 'Sublime gracia']), (s) => s.some((x) => x.type === 'remove')],
    ['qué canciones tengo', ctx(0), (s) => s.some((x) => x.type === 'list' && x.what === 'options')],
    ['qué llevamos en el servicio', ctx(0, ['Sublime gracia']), (s) => s.some((x) => x.type === 'list' && x.what === 'service')],
    ['no, ninguna más', ctx(0, ['Sublime gracia']), (s) => s.some((x) => x.type === 'next')],
    ['sí', ctx(1), (s) => s.some((x) => x.type === 'which')],
    ['sí, la del púlpito', ctx(1), (s) => s.some((x) => x.type === 'add' && /p[uú]lpito/i.test(x.titles.join()))],
    ['déjalo, ya lo hago yo', ctx(2), (s) => s.some((x) => x.type === 'stop')],
    ['añade cuán grande es él al principio', ctx(0, ['Renuévame']), (s) => s.some((x) => x.type === 'add') && s.some((x) => x.type === 'move' && x.position === 'first')],
    ['mejor quita la última', ctx(0, ['Renuévame', 'Sublime gracia'], 'Sublime gracia'), (s) => s.some((x) => x.type === 'remove')],
    ['la de santo por siempre y después way maker', ctx(0), (s) => s.some((x) => x.type === 'add' && x.titles.length === 2)]
  ]
  for (const [text, c, ok] of cases) {
    it(text, async () => {
      expect(ok(await think(text, c))).toBe(true)
    }, 60000)
  }
})
