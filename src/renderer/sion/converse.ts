/**
 * Conversación del modo avanzado. Cada asistente tiene su propia conversación (memoria corta); se olvida tras
 * 10 minutos sin hablar. El cerebro solo PIDE herramientas: «buscar» (títulos exactos) y «orden» (una frase del modo
 * clásico, que se entiende con interpret() y la ejecuta el ejecutor de siempre).
 */
import { api } from '../api'
import type { AssistantId } from '@shared/sion/assistants'
import { interpret, type Intent, type NamedHint } from '@shared/sion/interpret'
import { BRAIN_TOOLS, cleanSay, systemPrompt } from '@shared/sion/persona'
import { guardBrainIntent } from '@shared/sion/permissions'
import { searchCatalog, type Reply } from './executor'
import { getMemory, refreshMemory, subscribeMemory } from './memoryStore'
import { insightFor, insightQuestion, insightSay, type InsightFound } from '@shared/sion/insightTool'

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
  /** lista completa por escrito (INSIGHT) */
  list?: string[]
}

/** Última lista de INSIGHT: «la segunda» o «el primero» la eligen durante 3 minutos. */
let lastInsight: { found: InsightFound; at: number } | null = null
export function pickInsight(n: number, project = false): Intent | null {
  if (!lastInsight || Date.now() - lastInsight.at > 3 * 60000) return null
  const it = lastInsight.found.items[n - 1]
  return it ? { kind: 'bible', ref: it.ref, project } : null
}

/** Frases con las que el cerebro afirma una acción («proyectando…», «he preparado…», «listo, ya está en pantalla»). */
const CLAIMS_ACTION = /^\s*(?:(?:señor|vale|de acuerdo|claro|perfecto|muy bien)[,.!]?\s*)*(?:proyectando|preparando|poniendo|añadiendo|quitando|mostrando|he (?:proyectado|preparado|puesto|añadido|quitado)|ya (?:está|esta) (?:en pantalla|proyectad|preparad)|listo[,.!]|hecho[,.!])/i

const ORDINALS: [RegExp, number][] = [
  [/\b(primer[oa]?|uno|una|1)\b/, 1], [/\b(segund[oa]|dos|2)\b/, 2], [/\b(tercer[oa]?|tres|3)\b/, 3],
  [/\b(cuart[oa]|cuatro|4)\b/, 4], [/\b(quint[oa]|cinco|5)\b/, 5], [/\b(ultim[oa])\b/, -1]
]

/**
 * Respuesta a «¿Preparo alguno?» tras una lista de INSIGHT: «sí, el segundo», «prepara el tercero», «proyecta la primera»,
 * «el de Juan» → ese pasaje; «sí» solo → pregunta cuál; «no» → nada. null = no es una respuesta a la lista.
 */
export function insightAnswer(text: string): { intent: Intent } | { ask: string } | { done: string } | null {
  if (!lastInsight || Date.now() - lastInsight.at > 3 * 60000) return null
  const t = text.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[¿?¡!.,]/g, ' ').replace(/\s+/g, ' ').trim()
  const items = lastInsight.found.items
  const project = /\b(proyecta|proyectalo|proyectala|saca|sacalo|sacala|en pantalla|en directo)\b/.test(t)
  for (const [re, n] of ORDINALS) {
    if (!re.test(t)) continue
    const it = items[n === -1 ? items.length - 1 : n - 1]
    if (it) return { intent: { kind: 'bible', ref: it.ref, project } }
  }
  // «el de Juan», «el de Romanos»: el pasaje cuyo nombre lo contiene
  const de = /\b(?:el|la) de ([a-z0-9 ]+)$/.exec(t)
  if (de) {
    const hit = items.find((i) => i.label.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(de[1].trim()))
    if (hit) return { intent: { kind: 'bible', ref: hit.ref, project } }
  }
  if (/^(si|vale|claro|de acuerdo|venga|ok|por favor|si por favor|si gracias)$/.test(t)) return { ask: '¿Cuál? Dígame el número: el primero, el segundo…' }
  if (/^(no|no gracias|ninguno|ninguna|nada|dejalo)$/.test(t)) {
    lastInsight = null
    return { done: 'De acuerdo, señor.' }
  }
  return null
}

function insightReply(id: AssistantId, f: InsightFound): BrainAnswer {
  lastInsight = { found: f, at: Date.now() }
  const say = insightSay(f)
  addLine(id, { who: 'assistant', text: say, list: f.items.map((i, n) => `${n + 1}. ${i.label} — ${i.why}`) })
  // pregunta si prepara alguno: el micrófono sigue abierto para «la segunda», «prepara el primero»…
  return { say, chat: f.items.length > 0 }
}

/** Humor elegido en el panel de SION (lo aplica el controlador con los ajustes). */
let humor: 'none' | 'subtle' | 'more' = 'subtle'
/** Memoria duradera (lo que el usuario pidió recordar); se mete en la ficha del cerebro. */
let memory: string[] = []
subscribeMemory(() => {
  memory = getMemory().map((x) => x.text)
  warmed = ''
})

export function setHumor(h: typeof humor): void {
  void refreshMemory()
  if (h !== humor) warmed = ''
  humor = h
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
  return () => {
    subs.delete(f)
  }
}
export function forgetChat(id: AssistantId): void {
  convs.delete(id)
  subs.forEach((f) => f())
}

/**
 * Orden resuelta por el modo clásico (sin cerebro): se apunta igual en el chat y en la conversación,
 * para que el cerebro sepa qué se acaba de hacer («y ahora el siguiente», «quítalo»).
 */
export function noteExchange(id: AssistantId, user: string, said: string): void {
  const c = conv(id)
  c.at = Date.now()
  c.msgs.push({ role: 'user', content: user }, { role: 'assistant', content: said })
  addLine(id, { who: 'user', text: user })
  addLine(id, { who: 'assistant', text: said })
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

const KIND: Record<string, NamedHint | undefined> = { cancion: 'song', video: 'video', imagen: 'image', camara: 'camera', temporizador: 'timer' }

/**
 * Que el cerebro lea ya sus instrucciones (al decir «Oye …» o abrir el chat): la primera lectura es la lenta
 * (unos 18 s en la 940M) y luego la recuerda; así la primera pregunta tarda como las demás.
 */
let warmed = ''
export function warmBrain(id: AssistantId): void {
  if (warmed === id) return
  warmed = id
  void api('sion:brainChat', [{ role: 'system', content: systemPrompt(id, humor, memory) }, { role: 'user', content: 'hola' }], BRAIN_TOOLS, 16).catch(() => {
    warmed = ''
  })
}
/** El cerebro se cerró (apagado o 5 minutos sin uso): la próxima vez hay que volver a prepararlo. */
export function brainCold(): void {
  warmed = ''
}
window.gf?.on?.('sion:brain', (s) => {
  const st = (s as { state?: string }).state
  if (st !== 'ready' && st !== 'starting') brainCold()
})

export interface BrainAnswer {
  say: string
  /** respuesta de conversación (sin orden): el micrófono sigue abierto para que el usuario conteste */
  chat?: boolean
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
  // «¿qué versículos van con…?»: directo a INSIGHT, sin esperar al cerebro
  const tema = insightQuestion(text)
  if (tema) {
    const f = insightFor(tema)
    c.msgs.push({ role: 'assistant', content: insightSay(f) + ' ' + f.items.map((i, n) => `(${n + 1}) ${i.label}`).join(' ') })
    return insightReply(id, f)
  }
  /** títulos que encontró «buscar» en esta petición */
  let found: { tipo: string; titulo: string }[] = []
  const wantsScreen = /proyect|saca|pantalla|directo/i.test(text)
  for (let round = 0; round < ROUNDS; round++) {
    const r = await api('sion:brainChat', [{ role: 'system', content: systemPrompt(id, humor, memory) }, ...recent(c.msgs)], BRAIN_TOOLS, 300)
    const m = (r.message ?? {}) as { content?: string | null; tool_calls?: ToolCall[] }
    // otro alfabeto (ruso, chino…): el modelo pequeño se ha ido; se descarta y se intenta otra vez
    if (!m.tool_calls?.length && /[\u0400-\u04ff\u0600-\u06ff\u3040-\u9fff]/.test(m.content ?? '')) continue
    const calls = (m.tool_calls ?? []).filter((t) => t?.function?.name)
    // los modelos pequeños a veces escriben la herramienta como texto: «Buscar("cuan grande")», «orden("siguiente")»
    const written = !calls.length && /^\s*(buscar|orden|insight)\s*\(\s*["«]([^"»]+)["»](?:\s*,\s*["«]([^"»]+)["»])?/i.exec(m.content ?? '')
    // tras buscar, a veces escribe la orden sin la herramienta: «Pon la canción Cuán grande es Él.»
    const plain = (m.content ?? '').trim().replace(/[.!]+$/, '')
    if (!calls.length && !written && round > 0 && /^(pon|proyecta|prepara)\b/i.test(plain) && plain.length < 120) {
      const i = interpret(plain)
      if (i.kind === 'named' || i.kind === 'bible') {
        calls.push({ function: { name: 'orden', arguments: { frase: plain } } })
        m.content = null
      }
    }
    // dice que lo ha hecho («Preparado. La canción X…») sin pedir la orden: se hace de verdad (nunca afirma algo que no pasó)
    const named = !calls.length && !written ? found.find((f) => (m.content ?? '').toLowerCase().includes(f.titulo.toLowerCase())) : undefined
    if (named && calls.length === 0) {
      const word: Record<string, string> = { 'canción': 'la canción', 'vídeo': 'el vídeo', imagen: 'la imagen', 'cámara': 'la cámara', temporizador: 'el temporizador' }
      calls.push({ function: { name: 'orden', arguments: { frase: `${wantsScreen ? 'proyecta' : 'pon'} ${word[named.tipo] ?? ''} ${named.titulo}`.replace(/\s+/g, ' ') } } })
      m.content = null
    }
    if (written) {
      const name = written[1].toLowerCase()
      calls.push({ function: { name, arguments: name === 'orden' ? { frase: written[2] } : name === 'insight' ? { tema: written[2] } : { texto: written[2], tipo: written[3] ?? 'todo' } } })
      m.content = null
    }
    // dice que lo está haciendo («Señor, proyectando versículos…») sin pedir ninguna orden: nunca afirma algo que no pasó
    if (!calls.length && CLAIMS_ACTION.test(m.content ?? '')) {
      if (round < ROUNDS - 1) {
        c.msgs.push({ role: 'assistant', content: m.content ?? '' })
        c.msgs.push({ role: 'user', content: '(Aviso del programa: no has hecho nada todavía. Usa una herramienta para hacerlo, o di con sencillez que no puedes.)' })
        continue
      }
      const say = 'Perdone, señor, no he sabido hacerlo. Dígamelo de otra forma.'
      addLine(id, { who: 'assistant', text: say })
      return { say, chat: true }
    }
    if (!calls.length) {
      const say = cleanSay(m.content ?? '') || 'Perdone, señor, no sabría qué decirle.'
      c.msgs.push({ role: 'assistant', content: say })
      addLine(id, { who: 'assistant', text: say })
      return { say, chat: true }
    }
    const call = calls[0]
    const callId = call.id || `c${Date.now()}`
    c.msgs.push({ role: 'assistant', content: m.content ?? null, tool_calls: [{ ...call, id: callId, type: 'function' }] })
    const a = args(call)
    if (call.function.name === 'insight') {
      const f = insightFor(String(a.tema ?? text))
      c.msgs.push({ role: 'tool', tool_call_id: callId, content: f.items.map((i, n) => `(${n + 1}) ${i.label}: ${i.why}`).join('\n') || 'Sin pasajes revisados.' })
      c.msgs.push({ role: 'assistant', content: insightSay(f) })
      return insightReply(id, f)
    }
    if (call.function.name === 'buscar') {
      found = await searchCatalog(String(a.texto ?? ''), KIND[String(a.tipo ?? '')]).catch(() => [])
      c.msgs.push({ role: 'tool', tool_call_id: callId, content: JSON.stringify(found.length ? found : 'No hay nada con ese nombre.') })
      continue
    }
    if (call.function.name === 'orden') {
      const frase = String(a.frase ?? '').trim()
      // permisos: lo delicado que el usuario no dijo con sus palabras se pregunta antes (o se queda en Preparado)
      const intent = guardBrainIntent(interpret(frase), text)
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
