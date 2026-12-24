import { interpret, norm, type Intent } from './interpret'
/**
 * «Oídos mejorados» de SION: Whisper (whisper.cpp, licencia MIT) convierte en texto la frase dicha tras «Oye …».
 * Vosk sigue solo para la palabra de activación. Vale en los dos modos (clásico y avanzado): Whisper no conversa ni
 * decide nada, solo escribe lo que se ha dicho; quien entiende la orden sigue siendo el intérprete de siempre.
 * Medido en el PC de la 940M (i7-6700K): modelo base, frase de 6 s → 0,33 s, 179 MB.
 */
import type { BrainFile } from './brain'

/** whisper.cpp oficial b5907 (trae whisper-server.exe). Huella de la publicación de GitHub. */
export const EARS_RUNTIME: BrainFile & { version: string; exe: string } = {
  name: 'whisper-blas-bin-x64.zip',
  url: 'https://github.com/ggml-org/whisper.cpp/releases/download/b5907/whisper-blas-bin-x64.zip',
  bytes: 21955392,
  sha256: '98a4691eb23a3a2afe91b0773bea5b2b4bcd5e7432a49e588724e84268711f11',
  version: 'b5907',
  exe: 'Release/whisper-server.exe'
}

export type EarsModelId = 'base' | 'small'

/** Modelos de huggingface.co/ggerganov/whisper.cpp (huellas = las LFS de Hugging Face). */
export const EARS_MODELS: Record<EarsModelId, BrainFile & { label: string }> = {
  base: {
    name: 'ggml-base-q5_1.bin',
    url: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-base-q5_1.bin',
    bytes: 59707625,
    sha256: '422f1ae452ade6f30a004d7e5c6a43195e4433bc370bf23fac9cc591f01a8898',
    label: 'Rápido (base)'
  },
  small: {
    name: 'ggml-small-q5_1.bin',
    url: 'https://huggingface.co/ggerganov/whisper.cpp/resolve/main/ggml-small-q5_1.bin',
    bytes: 190085487,
    sha256: 'ae85e4a935d7a567bd102fe55afc16bb595bdb618e11b2fc7591bc08120411bb',
    label: 'Preciso (small)'
  }
}

/** Se cierra solo tras este tiempo sin oír nada (como el cerebro): 0 MB mientras no se usa. */
export const EARS_IDLE_MS = 5 * 60 * 1000
/** Si Whisper tarda más que esto, se usa lo que oyó Vosk (nunca se hace esperar al usuario). */
export const EARS_TIMEOUT_MS = 3000
/** Frase más larga que se envía (segundos). */
export const EARS_MAX_SECONDS = 30

export interface EarsStatus {
  state: 'off' | 'missing' | 'downloading' | 'starting' | 'ready' | 'error'
  model: EarsModelId
  modelLabel: string
  done?: number
  total?: number
  memMb?: number
  message?: string
}

/** Tarjeta con soltura (RTX/GTX con ≥ 6 GB) → small; el resto → base. Ambos van en el procesador. */
export function pickEarsModel(gpuMemMb = 0, cores = 4): EarsModelId {
  return gpuMemMb >= 6000 && cores >= 6 ? 'small' : 'base'
}

/**
 * Ventana de audio para Whisper según lo que dura la frase (50 trozos por segundo; 1500 = 30 s, lo normal).
 * Una ventana corta es mucho más rápida (0,33 s en vez de 0,85 s) sin perder calidad en frases cortas.
 */
export function audioCtxFor(seconds: number): number {
  return Math.max(384, Math.min(1500, Math.ceil(seconds * 50) + 64))
}

/** Hilos para Whisper: todos los del procesador; con OBS emitiendo, la mitad (la emisión va primero). */
export function earsThreads(cores: number, obsBusy: boolean): number {
  return Math.max(2, obsBusy ? Math.floor(cores / 2) : cores)
}

/** Texto de Whisper → texto como el del reconocedor de siempre: minúsculas, sin signos, sin «Oye …» delante. */
export function cleanTranscript(text: string): string {
  return text
    .replace(/\[[^\]]*\]|\([^)]*\)/g, ' ') // [música], (risas)…
    .toLowerCase()
    .replace(/(\d):(\d)/g, '$1§$2') // «3:16» se queda (es una cita)
    .replace(/[¿?¡!.,;:"«»“”…]/g, ' ')
    .replace(/§/g, ':')
    .replace(/\b(ponme|pon|quita|quitame|proyecta|prepara|preparame|añade)(la|lo|las|los)\b/g, '$1 $2') // «ponmela» → «ponme la»
    .replace(/\s+/g, ' ')
    .trim()
}

/** Cabecera WAV (PCM 16 bits, mono) para enviar el audio a whisper-server. */
export function wavFromPcm16(pcm: Uint8Array, rate = 16000): Uint8Array {
  const out = new Uint8Array(44 + pcm.length)
  const v = new DataView(out.buffer)
  const str = (o: number, s: string): void => {
    for (let i = 0; i < s.length; i++) out[o + i] = s.charCodeAt(i)
  }
  str(0, 'RIFF')
  v.setUint32(4, 36 + pcm.length, true)
  str(8, 'WAVE')
  str(12, 'fmt ')
  v.setUint32(16, 16, true)
  v.setUint16(20, 1, true)
  v.setUint16(22, 1, true)
  v.setUint32(24, rate, true)
  v.setUint32(28, rate * 2, true)
  v.setUint16(32, 2, true)
  v.setUint16(34, 16, true)
  str(36, 'data')
  v.setUint32(40, pcm.length, true)
  out.set(pcm, 44)
  return out
}

/** Pista para Whisper con lo que suele oír en GOD'S FAM (le ayuda con los títulos y las órdenes). Whisper admite unas 220 piezas. */
export const EARS_BASE_PROMPT = 'Oye SION. Proyecta, prepara, pon, quita, siguiente, anterior, pantalla en negro, logo, limpia, servicio, salmo, capítulo, versículo, Génesis, Juan, Romanos.'

/**
 * Pista completa: la base + títulos de canciones (primero las favoritas, luego las últimas tocadas), sin pasar de maxChars.
 */
export function earsPrompt(songs: { title: string; favorite?: boolean; updatedAt?: string }[], maxChars = 700): string {
  const sorted = [...songs].sort((a, b) => Number(!!b.favorite) - Number(!!a.favorite) || (b.updatedAt ?? '').localeCompare(a.updatedAt ?? ''))
  let out = EARS_BASE_PROMPT + ' Canciones:'
  let n = 0
  for (const s of sorted) {
    const t = s.title.replace(/[\r\n]+/g, ' ').trim()
    if (!t) continue
    const add = (n ? ', ' : ' ') + t
    if (out.length + add.length + 1 > maxChars) break
    out += add
    n++
  }
  return n ? out + '.' : EARS_BASE_PROMPT
}

function queryOf(i: Intent): string | null {
  if (i.kind === 'maybe') return queryOf(i.intent)
  if (i.kind === 'named' || i.kind === 'background' || i.kind === 'serviceRemove') return i.query
  if (i.kind === 'serviceAdd') return i.items.map(queryOf).filter(Boolean).join(' ') || null
  return null
}

/** Cuánto de un título existente aparece en lo dicho (0 a 1; el mejor título). */
export function titleScore(q: string, titles: string[]): number {
  const said = new Set(norm(q).split(' '))
  let best = 0
  for (const t of titles) {
    const w = norm(t).split(' ').filter((x) => x.length > 1)
    if (!w.length) continue
    const s = w.filter((x) => said.has(x)).length / w.length
    if (s > best) best = s
  }
  return best
}

/**
 * Elige entre lo que escribió Whisper y lo que oyó el reconocedor de siempre (que conoce los títulos reales).
 * Normalmente gana Whisper; gana el de siempre si Whisper no se entiende como orden y el otro sí, o si el de siempre
 * nombra una canción que existe y Whisper no.
 */
export function pickHeard(whisper: string, classic: string, titles: string[]): 'whisper' | 'classic' {
  if (!classic.trim()) return 'whisper'
  if (!whisper.trim()) return 'classic'
  const iw = interpret(whisper)
  const ic = interpret(classic)
  if (iw.kind === 'unknown' && ic.kind !== 'unknown') return 'classic'
  const qc = queryOf(ic)
  if (qc) {
    const sc = titleScore(qc, titles)
    const qw = queryOf(iw)
    const sw = qw ? titleScore(qw, titles) : 0
    // empate sin título completo: gana el de siempre (solo conoce títulos reales)
    if (sc >= 0.75 && (sw < sc || (sw === sc && sc < 1))) return 'classic'
  }
  return 'whisper'
}
