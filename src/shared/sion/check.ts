/**
 * GOD'S FAM CHECK × SION (0.6.0): qué comprueba CHECK del asistente y cómo lo resume SION en voz alta.
 * Reglas puras (sin Electron) para poder probarlas. Nunca cambian nada: solo informan.
 */
import type { CheckItem } from '../check'

type Part = { state: 'off' | 'missing' | 'downloading' | 'starting' | 'ready' | 'error'; message?: string } | null

export interface SionCheckInput {
  enabled: boolean
  name: string
  /** estado visible del asistente (store) y su texto si hay error */
  status: string
  statusText: string
  micProblem: string
  outProblem: string
  /** micrófonos conectados */
  mics: number
  earsOn: boolean
  ears: Part
  naturalOn: boolean
  natural: Part
  advanced: boolean
  brain: Part
  silent: boolean
  /** voces en español de Windows (la de reserva) */
  windowsVoices: number
  /** nombres del micrófono y los cascos elegidos (para decir qué se comprobó) */
  micLabel?: string
  outLabel?: string
  /** motivo del perfil del cerebro (dice si va en la tarjeta gráfica) */
  brainWhy?: string
}

export function sionIssues(x: SionCheckInput): CheckItem[] {
  if (!x.enabled) return []
  const out: CheckItem[] = []
  const add = (level: CheckItem['level'], title: string, fix: string, detail?: string): void => void out.push({ level, area: 'sion', title, fix, detail })
  if (x.mics === 0) add('error', 'No hay ningún micrófono conectado', `Conecte el micrófono de ${x.name} y elíjalo en su panel (icono de ${x.name} en la barra).`)
  else if (x.micProblem) add('error', x.micProblem, `Abra el panel de ${x.name} (su icono en la barra) y elija el micrófono.`)
  if (x.status === 'error') add('error', `${x.name} no puede escuchar`, `Abra su panel y vuelva a encenderlo. Si sigue igual, compruebe el micrófono y que el modelo de voz esté instalado.`, x.statusText || undefined)
  if (x.outProblem) add('warning', x.outProblem, `Conecte los cascos o elija otra salida en el panel de ${x.name}. Mientras tanto suena por el altavoz normal.`)
  if (x.earsOn && x.ears?.state === 'missing') add('warning', 'Los oídos mejorados no están descargados', `Panel de ${x.name} → «Oídos mejorados» → Descargar (una sola vez). Sin ellos entiende peor los nombres de las canciones.`)
  if (x.earsOn && x.ears?.state === 'error') add('warning', 'Los oídos mejorados dieron un error', `Desactívelos y vuelva a activarlos en el panel de ${x.name}.`, x.ears.message)
  const naturalOk = x.naturalOn && x.natural?.state !== 'missing' && x.natural?.state !== 'error'
  if (x.naturalOn && x.natural?.state === 'missing') add('tip', 'Las voces naturales no están descargadas', `Panel de ${x.name} → «Voces naturales» → Descargar. Mientras tanto habla con la voz de Windows.`)
  if (x.naturalOn && x.natural?.state === 'error') add('warning', 'La voz natural dio un error', 'Mientras tanto habla con la voz de Windows. Desactive y active «Voces naturales» en su panel.', x.natural.message)
  if (!naturalOk && x.windowsVoices === 0) add('error', 'No hay ninguna voz para hablar', 'Descargue las voces naturales en el panel del asistente, o instale una voz en español en Windows (Configuración → Hora e idioma → Voz).')
  if (x.advanced && x.brain?.state === 'missing') add('warning', 'El modo avanzado no tiene el cerebro descargado', `Panel de ${x.name} → «Modo avanzado» → Descargar, o apague el modo avanzado (las órdenes normales funcionan igual).`)
  if (x.advanced && x.brain?.state === 'error') add('warning', 'El cerebro del modo avanzado dio un error', 'Las órdenes normales siguen funcionando. Apague y encienda el modo avanzado.', x.brain.message)
  if (x.silent) add('tip', `${x.name} está en silencio`, 'Pulse «Silenciado» en la barra de arriba para que vuelva a hablar.')
  return out
}

const plural = (n: number, one: string, many: string, art = 'un'): string => `${n === 1 ? art : n} ${n === 1 ? one : many}`

/** Lo que dice SION después de «haz un chequeo». Corto: el detalle está en la ventana de CHECK. */
export function checkSummary(items: CheckItem[]): string {
  const e = items.filter((i) => i.level === 'error')
  const w = items.filter((i) => i.level === 'warning')
  const t = items.filter((i) => i.level === 'tip')
  const clean = (s: string): string => s.replace(/[«»"]/g, '').replace(/\.$/, '')
  if (!e.length && !w.length) {
    return t.length ? `Todo está bien para el culto. Le dejo ${plural(t.length, 'recomendación', 'recomendaciones', 'una')} en la ventana de CHECK.` : 'He revisado todo: no hay ningún problema. Todo listo para el culto.'
  }
  const first = e[0] ?? w[0]
  const head = e.length
    ? `Hay ${plural(e.length, 'problema grave', 'problemas graves')}${w.length ? ` y ${plural(w.length, 'aviso', 'avisos')}` : ''}.`
    : `No hay nada grave. Hay ${plural(w.length, 'aviso', 'avisos')}.`
  return `${head} ${e.length ? 'El más importante' : 'El primero'}: ${clean(first.title)}. ${clean(first.fix)}.`
}

/**
 * Lo que está bien del asistente, en frases cortas para la sección «Comprobado y bien» de CHECK
 * (antes, si todo iba bien, SION no aparecía y parecía que no se comprobaba).
 */
export function sionPassed(x: SionCheckInput): string[] {
  if (!x.enabled) return []
  const bad = new Set(sionIssues(x).map((i) => i.title))
  const out: string[] = []
  const has = (s: string): boolean => [...bad].some((t) => t.includes(s))
  if (x.mics > 0 && !x.micProblem && x.status !== 'error') out.push(`${x.name} escucha${x.micLabel ? ` con «${x.micLabel}»` : ''}.`)
  if (!x.outProblem && x.outLabel) out.push(`${x.name} responde por «${x.outLabel}».`)
  if (x.earsOn && (x.ears?.state === 'ready' || x.ears?.state === 'off')) out.push('Oídos mejorados instalados.')
  if (x.naturalOn && (x.natural?.state === 'ready' || x.natural?.state === 'off')) out.push('Voz natural instalada.')
  else if (x.windowsVoices > 0 && !has('voz')) out.push('Voz de Windows disponible.')
  if (x.advanced && (x.brain?.state === 'ready' || x.brain?.state === 'off' || x.brain?.state === 'starting'))
    out.push(`Modo avanzado: cerebro instalado${x.brain?.state === 'ready' ? ' y preparado' : ''}${x.brainWhy && /en la tarjeta gráfica/.test(x.brainWhy) ? ', en la tarjeta gráfica' : ''}.`)
  return out
}
