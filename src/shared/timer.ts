/** Cálculo de los temporizadores (sin dependencias: se usa en la interfaz, la proyección y las pruebas). */
import type { Timer, TimerConfig, TimerRun } from './types'

export const DEFAULT_TIMER: TimerConfig = {
  kind: 'countdown',
  seconds: 5 * 60,
  until: '10:30',
  style: 'ring',
  font: 'Tahoma',
  color: '#e0201e',
  textColor: '#ffffff',
  title: 'Empezamos en',
  end: 'text',
  endText: '¡Bienvenidos!',
  anim: 'pulse',
  showSeconds: false,
  bg: null
}

export interface TimerValue {
  /** Texto de las cifras («4:59», «-0:12», «10:30»). */
  digits: string
  /** Texto final en lugar de las cifras (cuenta atrás terminada con «mostrar un texto»). */
  endText: string | null
  /** 0 a 1: lo que queda (cuenta atrás) o los segundos del minuto (cronómetro y reloj). */
  progress: number
  /** Ha llegado a cero y sigue en negativo. */
  over: boolean
  /** Últimos 10 segundos de una cuenta atrás. */
  final: boolean
  /** Reloj: horas, minutos y segundos para las agujas. */
  h: number
  m: number
  s: number
}

/** «4:59», «1:02:03» (con horas solo si hacen falta). */
export function formatDuration(totalSeconds: number): string {
  const t = Math.max(0, Math.floor(totalSeconds))
  const h = Math.floor(t / 3600)
  const m = Math.floor((t % 3600) / 60)
  const s = t % 60
  const ss = String(s).padStart(2, '0')
  return h > 0 ? `${h}:${String(m).padStart(2, '0')}:${ss}` : `${m}:${ss}`
}

/** Momento de la hora «HH:MM» de hoy; si ya pasó hace más de 12 h, la de mañana. */
export function untilTarget(hhmm: string, now: number): number {
  const [h, m] = hhmm.split(':').map(Number)
  const d = new Date(now)
  d.setHours(h || 0, m || 0, 0, 0)
  let t = d.getTime()
  if (now - t > 12 * 3600_000) t += 24 * 3600_000
  return t
}

/**
 * Valor del temporizador en un momento dado.
 * run = null → vista quieta (Preparado, miniaturas): se ve la duración completa o la hora actual.
 */
export function timerValue(cfg: TimerConfig, run: TimerRun | null, now: number): TimerValue {
  // puede ser negativo: «+1 minuto» en directo adelanta el inicio
  const elapsed = run ? ((run.pausedAt ?? now) - run.startedAt) / 1000 : 0
  const at = run?.pausedAt ?? now
  const d = new Date(at)
  const base = { h: d.getHours(), m: d.getMinutes(), s: d.getSeconds() }
  if (cfg.kind === 'clock') {
    const hh = String(base.h).padStart(2, '0')
    const mm = String(base.m).padStart(2, '0')
    return { ...base, digits: cfg.showSeconds ? `${hh}:${mm}:${String(base.s).padStart(2, '0')}` : `${hh}:${mm}`, endText: null, progress: base.s / 60, over: false, final: false }
  }
  if (cfg.kind === 'countup') {
    const e = Math.max(0, Math.floor(elapsed))
    return { ...base, digits: formatDuration(e), endText: null, progress: (e % 60) / 60, over: false, final: false }
  }
  // cuenta atrás (duración fija o hasta una hora)
  let total: number
  let remain: number
  if (cfg.kind === 'until') {
    const target = untilTarget(cfg.until, run?.startedAt ?? now)
    total = Math.max(1, (target - (run?.startedAt ?? now)) / 1000)
    remain = (target - at) / 1000
  } else {
    total = cfg.seconds
    remain = cfg.seconds - elapsed
  }
  // se redondea hacia arriba: «0:01» se ve durante el último segundo y «0:00» justo al terminar
  const r = Math.ceil(remain - 1e-6)
  if (r > 0) return { ...base, digits: formatDuration(r), endText: null, progress: Math.min(1, Math.max(0, remain / total)), over: false, final: r <= 10 }
  if (cfg.end === 'negative') return { ...base, digits: '-' + formatDuration(-remain), endText: null, progress: 0, over: true, final: false }
  if (cfg.end === 'text' && cfg.endText.trim()) return { ...base, digits: '0:00', endText: cfg.endText.trim(), progress: 0, over: false, final: false }
  return { ...base, digits: '0:00', endText: null, progress: 0, over: false, final: false }
}

export const TIMER_KIND_LABEL: Record<TimerConfig['kind'], string> = {
  countdown: 'Cuenta atrás',
  until: 'Hasta una hora',
  countup: 'Cronómetro',
  clock: 'Reloj (hora actual)'
}

export const TIMER_STYLE_LABEL: Record<TimerConfig['style'], string> = {
  simple: 'Simple',
  ring: 'Circular',
  dial: 'Reloj de agujas',
  bar: 'Barra',
  flip: 'Tarjetas',
  led: 'Digital',
  dots: 'Puntos'
}

export const TIMER_ANIM_LABEL: Record<TimerConfig['anim'], string> = {
  none: 'Ninguna',
  pulse: 'Latido en los últimos 10 s',
  glow: 'Brillo',
  slide: 'Cifras que se deslizan'
}

/** Letras que trae Windows (funcionan sin Internet). */
export const TIMER_FONTS = ['Tahoma', 'Arial', 'Arial Black', 'Segoe UI', 'Verdana', 'Trebuchet MS', 'Georgia', 'Impact', 'Courier New', 'Consolas']

export const timerSubtitle = (t: Timer | TimerConfig): string =>
  t.kind === 'countdown' ? formatDuration(t.seconds) : t.kind === 'until' ? `hasta las ${t.until}` : TIMER_KIND_LABEL[t.kind]
