/**
 * Parecido entre un nombre oído y un nombre real del programa (canciones, vídeos, imágenes, fuentes). Puro, sin Electron.
 * Tolera letras mal oídas, números dichos con palabras, siglas deletreadas y nombres que no son españoles (por cómo suenan).
 */
import { norm } from './interpret'

/** Parecido entre dos palabras (0–1), tolerando una o dos letras mal oídas. */
export function wordSim(a: string, b: string): number {
  if (a === b) return 1
  if (a.length >= 4 && (b.startsWith(a) || a.startsWith(b))) return 0.85
  const m = a.length
  const n = b.length
  if (Math.abs(m - n) > 2) return 0
  const d: number[] = Array.from({ length: n + 1 }, (_, j) => j)
  for (let i = 1; i <= m; i++) {
    let prev = d[0]
    d[0] = i
    for (let j = 1; j <= n; j++) {
      const tmp = d[j]
      d[j] = Math.min(d[j] + 1, d[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1))
      prev = tmp
    }
  }
  const dist = d[n]
  const max = Math.max(m, n)
  return max >= 5 && dist === 1 ? 0.8 : max >= 7 && dist === 2 ? 0.6 : 0
}

const STOP = new Set(['el', 'la', 'los', 'las', 'de', 'del', 'y', 'a', 'en', 'un', 'una', 'mi', 'tu', 'su', 'que'])
const toks = (s: string): string[] => norm(s).split(' ').filter((w) => w && !STOP.has(w))
const DIGIT_WORDS = ['uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez']
/** «cámara uno» ↔ «Cámara 1» */
const withDigits = (s: string): string => norm(s).replace(/\b(uno|una|dos|tres|cuatro|cinco|seis|siete|ocho|nueve|diez)\b/g, (w) => String(DIGIT_WORDS.indexOf(w === 'una' ? 'uno' : w) + 1))

/** Letras dichas por su nombre («u ese be» → «usb», «o be ese» → «obs»): los nombres de aparatos suelen ser siglas. */
const LETTER_NAMES: Record<string, string> = {
  a: 'a', be: 'b', ce: 'c', de: 'd', e: 'e', efe: 'f', ge: 'g', hache: 'h', i: 'i', jota: 'j', ka: 'k', ele: 'l', eme: 'm', ene: 'n',
  o: 'o', pe: 'p', cu: 'q', erre: 'r', ere: 'r', ese: 's', te: 't', u: 'u', uve: 'v', ve: 'v', equis: 'x', zeta: 'z'
}
function spelled(s: string): string {
  const out: string[] = []
  let run: string[] = []
  const flush = (): void => {
    if (run.length >= 2) out.push(run.map((w) => LETTER_NAMES[w]).join(''))
    else out.push(...run)
    run = []
  }
  for (const w of norm(s).split(' ').filter(Boolean)) {
    if (LETTER_NAMES[w] !== undefined) run.push(w)
    else {
      flush()
      out.push(w)
    }
  }
  flush()
  return out.join(' ')
}

/**
 * Cómo SUENA una palabra en español (para nombres que no son españoles: «Chicony» se oye «chico ni»).
 * y/ll→i, v→b, z/ce/ci→s, qu/k/c→k, h muda, letras dobles una sola vez.
 */
export function soundKey(w: string): string {
  return norm(w)
    .replace(/ll/g, 'i')
    .replace(/y/g, 'i')
    .replace(/qu/g, 'k')
    .replace(/c([ei])/g, 's$1')
    .replace(/c/g, 'k')
    .replace(/z/g, 's')
    .replace(/v/g, 'b')
    .replace(/w/g, 'u')
    .replace(/h/g, '')
    .replace(/(.)\1+/g, '$1')
}

/** Puntuación (0–1) de un nombre frente a lo oído: palabras oídas presentes en el nombre, y al revés. */
export function nameScore(query: string, title: string): number {
  const one = (a: string, b: string): number => {
    if (norm(a) === norm(b)) return 1
    const q = toks(a)
    const t = toks(b)
    if (!q.length || !t.length) return 0
    const cover = (x: string[], y: string[]): number => x.reduce((s, w) => s + Math.max(...y.map((z) => wordSim(w, z))), 0) / x.length
    return cover(q, t) * 0.65 + cover(t, q) * 0.35
  }
  const bySound = (a: string, b: string): number => {
    const q = toks(a).map(soundKey).filter(Boolean)
    const t = toks(b).map(soundKey).filter(Boolean)
    if (!q.length || !t.length) return 0
    // una palabra del nombre oída partida en dos o tres («chico ni» → «chikoni» = «Chicony»)
    const joined: { w: string; from: number; to: number }[] = []
    for (let i = 0; i < q.length; i++) for (let k = 2; k <= 3 && i + k <= q.length; k++) joined.push({ w: q.slice(i, i + k).join(''), from: i, to: i + k })
    const hit = (w: string): number => Math.max(...[...q, ...joined.map((j) => j.w)].map((x) => wordSim(x, w)))
    const cover = t.reduce((s, w) => s + hit(w), 0) / t.length
    // cada palabra oída: lo que se parece a una del nombre; si forma parte de un trozo partido que coincide, cuenta entera
    const heardBy = q.map((w) => Math.max(...t.map((z) => wordSim(w, z))))
    for (const j of joined) {
      const s = Math.max(...t.map((z) => wordSim(j.w, z)))
      if (s >= 0.6) for (let i = j.from; i < j.to; i++) heardBy[i] = Math.max(heardBy[i], s)
    }
    const heard = heardBy.reduce((s, x) => s + x, 0) / q.length
    return (heard * 0.65 + cover * 0.35) * 0.95
  }
  const forms = (s: string): string[] => [...new Set([s, withDigits(s), spelled(s), withDigits(spelled(s))])]
  let best = 0
  for (const q of forms(query)) for (const t of forms(title)) best = Math.max(best, one(q, t), bySound(q, t))
  return best
}
