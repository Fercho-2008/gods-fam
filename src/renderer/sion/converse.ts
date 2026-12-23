/**
 * Conversación del modo avanzado. Cada asistente tiene su propia conversación (memoria corta); se olvida tras
 * 10 minutos sin hablar. El cerebro solo PIDE herramientas: «buscar» (títulos exactos) y «orden» (una frase del modo
 * clásico, que se entiende con interpret() y la ejecuta el ejecutor de siempre).
 */
import { api } from '../api'
import type { AssistantId } from '@shared/sion/assistants'
import { interpret, type Intent, type NamedHint } from '@shared/sion/interpret'
import { BRAIN_TOOLS, cleanSay, systemPrompt } from '@shared/sion/persona'
import { searchCatalog, type Reply } from './executor'

interface ToolCall {
  id?: string
  type?: 'function'
  function: { name: string; arguments: string | Record<string, unknown> }
}
interface Msg {
  [k: string]: unknown
  role: 'user' | 'assistant' | 'tool'
  content: string | null
  tool_calls?: ToolCall[]
  tool_call_id?: string
}
export interface ChatLine {
  who: 'user' | 'assistant'
  text: string
  /** lo que se hizo en GOD'S FAM, si se hizo algo */
  did?: string
}

const KEEP = 14
const FORGET_MS = 10 * 60 * 1000
const ROUNDS = 3

const convs = new Map<AssistantId, { msgs: Msg[]; lines: ChatLine[]; at: number }>()
const subs = new Set<() => void>()
const empty: ChatLine[] = []

function conv(id: AssistantId): { msgs: Msg[]; lines: ChatLine[]; at: number } {
  let c = convs.get(id)
  if (!c || Date.now() - c.at > FORGET_MS) {
    c = { msgs: [], lines: [], at: Date.now() }
    convs.set(id, c)
  }
  return c
}
function addLine(id: AssistantId, l: ChatLine): void {
  const c = conv(id)
  c.lines = [...c.lines, l].slice(-40)
  subs.forEach((f) => f())
}
export function chatLines(id: AssistantId): ChatLine[] {
  return convs.get(id)?.lines ?? empty
}
export function subscribeChat(f: () => void): () => void {
  subs.add(f)
  return () => subs.delete(f)
}
export function forgetChat(id: AssistantId): void {
  convs.delete(id)
  subs.forEach((f) => f())
}

/** Últimos mensajes, empezando siempre por uno del usuario (para no partir una petición de herramienta). */
function recent(msgs: Msg[]): Msg[] {
  let r = msgs.slice(-KEEP)
  while (r.length && r[0].role !== 'user') r = r.slice(1)
  return r
}

function args(call: ToolCall): Record<string, unknown> {
  const a = call.function.arguments
  if (typeof a !== 'string') return a ?? {}
  try {
    return JSON.parse(a) as Record<string, unknown>
  } catch {
    return {}
  }
}

const KIND: Record<string, NamedHint | undefined> = { cancion: 'song', video: 'video', imagen: 'image', camara: 'camera' }

export interface BrainAnswer {
  say: string
  /** si se ejecutó una orden: la intención y la respuesta del ejecutor (puede traer una pregunta) */
  intent?: Intent
  reply?: Reply
}

/**
 * Una frase del usuario (oída o escrita) → respuesta. `run` ejecuta la intención con el ejecutor de siempre.
 * Lanza si el cerebro no está disponible: quien llama vuelve al modo clásico.
 */
export async function converse(id: AssistantId, text: string, run: (i: Intent) => Promise<Reply>): Promise<BrainAnswer> {
  const c = conv(id)
  c.at = Date.now()
  c.msgs.push({ role: 'user', content: text })
  addLine(id, { who: 'user', text })
  for (let round = 0; round < ROUNDS; round++) {
    const r = await api('sion:brainChat', [{ role: 'system', content: systemPrompt(id) }, ...recent(c.msgs)], BRAIN_TOOLS, 300)
    const m = (r.message ?? {}) as { content?: string | null; tool_calls?: ToolCall[] }
    const calls = (m.tool_calls ?? []).filter((t) => t?.function?.name)
    if (!calls.length) {
      const say = cleanSay(m.content ?? '') || 'Perdone, señor, no sabría qué decirle.'
      c.msgs.push({ role: 'assistant', content: say })
      addLine(id, { who: 'assistant', text: say })
      return { say }
    }
    const call = calls[0]
    const callId = call.id || `c${Date.now()}`
    c.msgs.push({ role: 'assistant', content: m.content ?? null, tool_calls: [{ ...call, id: callId, type: 'function' }] })
    const a = args(call)
    if (call.function.name === 'buscar') {
      const found = await searchCatalog(String(a.texto ?? ''), KIND[String(a.tipo ?? '')]).catch(() => [])
      c.msgs.push({ role: 'tool', tool_call_id: callId, content: JSON.stringify(found.length ? found : 'No hay nada con ese nombre.') })
      continue
    }
    if (call.function.name === 'orden') {
      const frase = String(a.frase ?? '').trim()
      const intent = interpret(frase)
      if (!frase || intent.kind === 'unknown') {
        c.msgs.push({ role: 'tool', tool_call_id: callId, content: 'Esa frase no se entiende. Use exactamente una de las frases de la lista.' })
        continue
      }
      const reply = await run(intent)
      c.msgs.push({ role: 'tool', tool_call_id: callId, content: reply.say })
      c.msgs.push({ role: 'assistant', content: reply.say })
      addLine(id, { who: 'assistant', text: reply.say, did: frase })
      return { say: reply.say, intent, reply }
    }
    c.msgs.push({ role: 'tool', tool_call_id: callId, content: 'Esa herramienta no existe.' })
  }
  const say = 'Perdone, señor, no he sabido hacerlo. ¿Puede decírmelo de otra forma?'
  c.msgs.push({ role: 'assistant', content: say })
  addLine(id, { who: 'assistant', text: say })
  return { say }
}
