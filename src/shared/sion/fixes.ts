/**
 * SION aprende de los arreglos (0.6.0). Cuando un problema que SION ha avisado se arregla (p. ej. la cámara desconectada
 * vuelve a dar imagen al abrirla otra vez), guarda «problema → lo que funcionó» en «Lo que recuerda», como una frase
 * normal que el usuario ve y puede borrar. La próxima vez propone ese arreglo y solo lo hace si le dicen que sí.
 * Reglas puras para poder probarlas.
 */

export interface LearnedFix {
  problem: 'camera'
  /** nombre de la cámara tal como la ve Windows */
  subject: string
  action: 'reopen-camera'
}

const PREFIX = 'Arreglo aprendido: '
const CAMERA = /^Arreglo aprendido: si se desconecta la cámara «(.+)», volver a abrirla\.$/

/** Frase que se guarda en «Lo que recuerda». */
export function fixMemoryText(f: LearnedFix): string {
  return `${PREFIX}si se desconecta la cámara «${f.subject}», volver a abrirla.`
}

export function parseFix(text: string): LearnedFix | null {
  const m = CAMERA.exec(text.trim())
  return m ? { problem: 'camera', subject: m[1], action: 'reopen-camera' } : null
}

/** ¿Hay un arreglo aprendido para este problema? */
export function findFix(memory: string[], problem: LearnedFix['problem'], subject: string): LearnedFix | null {
  for (const t of memory) {
    const f = parseFix(t)
    if (f && f.problem === problem && f.subject === subject) return f
  }
  return null
}

/** Lo que dice SION cuando el problema vuelve y ya sabe cómo se arregló. */
export function offerText(f: LearnedFix): string {
  return `Se ha desconectado la cámara ${f.subject}. La última vez se arregló volviéndola a abrir. ¿Lo hago?`
}

/** Solo se aprende si se arregló en un tiempo razonable (no si la cámara vuelve horas después). */
export const LEARN_WITHIN_MS = 15 * 60_000
