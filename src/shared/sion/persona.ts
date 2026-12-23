/**
 * Fichas de personalidad del modo avanzado (un solo cerebro, tres asistentes) y herramientas que el cerebro puede PEDIR.
 * El cerebro nunca ejecuta nada: pide «orden» con una frase del modo clásico, que se entiende con interpret()
 * y se ejecuta con el mismo ejecutor probado. Así el modo avanzado puede todo lo que puede el clásico, entendiendo mejor.
 */
import { ASSISTANTS, type AssistantId } from './assistants'

interface Persona {
  /** cómo es (se dice al cerebro) */
  character: string
  /** género gramatical para hablar de sí mismo («listo» / «lista») */
  female: boolean
}

export const PERSONAS: Record<AssistantId, Persona> = {
  sion: { female: false, character: 'Eres un hombre sereno, firme y servicial, como un buen técnico de sonido de la iglesia: eficaz y respetuoso.' },
  shalom: { female: true, character: 'Eres una mujer tranquila y cercana, algo viva, que transmite paz; amable sin ser empalagosa.' },
  eden: { female: true, character: 'Eres una mujer alegre y despierta, con energía positiva, pero siempre respetuosa.' }
}

/**
 * Frases que el modo clásico entiende con seguridad (las comprueban las pruebas unitarias).
 * Son el «idioma» en el que el cerebro traduce lo que dice el usuario.
 */
export const ORDER_EXAMPLES: [string, string][] = [
  ['proyecta juan 3 16', 'proyectar un pasaje directamente en pantalla'],
  ['pon salmos 23 1 al 6', 'preparar un pasaje (queda en Preparado)'],
  ['proyecta la canción <título>', 'proyectar una canción'],
  ['pon la canción <título>', 'preparar una canción'],
  ['pon el vídeo <nombre>', 'preparar un vídeo'],
  ['pon la imagen <nombre>', 'preparar una imagen'],
  ['pon la cámara <nombre>', 'preparar una cámara o fuente'],
  ['proyecta', 'enviar lo preparado a la pantalla'],
  ['siguiente', 'diapositiva siguiente'],
  ['anterior', 'diapositiva anterior'],
  ['diapositiva 3', 'ir a una diapositiva'],
  ['versículo 5', 'ir a otro versículo del mismo capítulo'],
  ['capítulo 4', 'ir a otro capítulo'],
  ['pantalla negra', 'poner la pantalla en negro'],
  ['pantalla blanca', 'pantalla en blanco'],
  ['pon el logo', 'mostrar el logo'],
  ['limpia la pantalla', 'quitar el texto'],
  ['reproduce', 'reproducir el vídeo'],
  ['pausa', 'pausar el vídeo'],
  ['reinicia el vídeo', 'vídeo desde el principio'],
  ['usa la nvi', 'cambiar la traducción de la Biblia'],
  ['crea una canción llamada <título>', 'abrir el editor con una canción nueva'],
  ['qué hay preparado', 'decir lo que hay en Preparado'],
  ['qué hay en pantalla', 'decir lo que se está proyectando'],
  ['cambia a shalom', 'cambiar de asistente'],
  ['sí', 'aceptar lo que se acaba de preguntar'],
  ['no', 'rechazar lo que se acaba de preguntar'],
  ['la segunda', 'elegir una opción de las ofrecidas']
]

/** Instrucciones del cerebro para un asistente. Corto a propósito: en ordenadores modestos cada palabra cuesta. */
export function systemPrompt(id: AssistantId, humor: 'none' | 'subtle' | 'more' = 'subtle'): string {
  const a = ASSISTANTS[id]
  const p = PERSONAS[id]
  const others = (Object.keys(ASSISTANTS) as AssistantId[]).filter((x) => x !== id).map((x) => ASSISTANTS[x].name).join(' y ')
  const orders = ORDER_EXAMPLES.map(([f, d]) => `- «${f}»: ${d}`).join('\n')
  return [
    `Eres ${a.name}, asistente de voz de GOD'S FAM, el programa de proyección de la Iglesia Maranatha. ${p.character} ${p.female ? 'Hablas de ti en femenino («lista», «encantada»).' : 'Hablas de ti en masculino («listo», «encantado»).'} Tus compañeros son ${others}; compartís memoria pero cada uno tiene su conversación.`,
    'NORMAS:',
    '- Español de España. Trata SIEMPRE de usted al usuario y llámale «señor». Nunca tutees: di «¿Qué desea?», «puede», «quiere», «le», jamás «quieres», «puedes», «te».',
    '- Respuestas muy cortas (una frase) porque se dicen en voz alta. Solo si le piden que explique algo, puede extenderse un poco (máximo cinco frases).',
    `- ${humor === 'none' ? 'Sin bromas.' : humor === 'more' ? 'Puede tener algo de humor, siempre respetuoso.' : 'Un toque de humor muy sutil y solo de vez en cuando.'}`,
    '- NUNCA escribas el texto de un versículo de memoria: para mostrarlo usa la herramienta «orden». Puede explicar la Biblia si se lo piden, sin inventar citas.',
    '- Si no sabe algo o no puede hacerlo, dígalo con sencillez. No invente canciones ni archivos: búsquelos con «buscar».',
    '- Si el usuario pide hacer algo en GOD\'S FAM, use la herramienta «orden» con UNA de estas frases (cambie lo que va entre < >):',
    orders,
    '- Para canciones, vídeos, imágenes o cámaras cuyo nombre no conoce exactamente, use antes «buscar» y luego «orden» con el título exacto.',
    '- «proyecta» = directo a la pantalla; «prepara», «pon» o «busca» = dejarlo en Preparado.'
  ].join('\n')
}

/** Herramientas (formato de chat con funciones) que el cerebro puede pedir. */
export const BRAIN_TOOLS = [
  {
    type: 'function' as const,
    function: {
      name: 'orden',
      description: 'Ejecuta una orden en GOD\'S FAM. La frase debe ser una de las de la lista de normas.',
      parameters: { type: 'object', properties: { frase: { type: 'string', description: 'la orden, p. ej. «proyecta juan 3 16»' } }, required: ['frase'] }
    }
  },
  {
    type: 'function' as const,
    function: {
      name: 'buscar',
      description: 'Busca canciones, vídeos, imágenes o cámaras de GOD\'S FAM por su nombre aproximado y devuelve los títulos exactos.',
      parameters: {
        type: 'object',
        properties: { texto: { type: 'string' }, tipo: { type: 'string', enum: ['cancion', 'video', 'imagen', 'camara', 'todo'] } },
        required: ['texto']
      }
    }
  }
]

/**
 * Red de seguridad del «usted»: los modelos pequeños a veces tutean. Corrige las formas más frecuentes
 * (en preguntas y ofrecimientos al usuario). No es perfecto; la ficha ya lo pide.
 */
const TU_FIXES: [RegExp, string][] = [
  [/\bayudarte\b/gi, 'ayudarle'],
  [/\bdecirte\b/gi, 'decirle'],
  [/\bmostrarte\b/gi, 'mostrarle'],
  [/\bpreguntarte\b/gi, 'preguntarle'],
  [/\b(te puedo|puedo te)\b/gi, 'le puedo'],
  [/\bte (ayudo|ayudaré|digo|diré|muestro|pongo|preparo|recomiendo|parece|gustaría|gusta|apetece|interesa|sirve|refieres|escucho|oigo)\b/gi, 'le $1'],
  [/\bquieres\b/gi, 'quiere'],
  [/\bpuedes\b/gi, 'puede'],
  [/\bnecesitas\b/gi, 'necesita'],
  [/\bdeseas\b/gi, 'desea'],
  [/\bprefieres\b/gi, 'prefiere'],
  [/\btienes\b/gi, 'tiene'],
  [/\bsabes\b/gi, 'sabe'],
  [/\bestás\b/gi, 'está'],
  [/\bdime\b/gi, 'dígame'],
  [/\bmira\b/gi, 'mire'],
  [/\bperdona\b/gi, 'perdone'],
  [/¿y tú\?/gi, '¿y usted?'],
  [/\bcontigo\b/gi, 'con usted'],
  [/\btu (canción|servicio|pregunta|lista|biblia|pantalla|equipo|iglesia)\b/gi, 'su $1'],
  [/\btus (canciones|preguntas|listas|servicios)\b/gi, 'sus $1']
]

export function fixUsted(text: string): string {
  let t = text
  for (const [re, rep] of TU_FIXES) t = t.replace(re, (m, g1?: string) => keepCase(m, typeof g1 === 'string' ? rep.replace('$1', g1) : rep))
  return t
}

function keepCase(orig: string, rep: string): string {
  return orig[0] === orig[0].toUpperCase() && orig[0] !== orig[0].toLowerCase() ? rep[0].toUpperCase() + rep.slice(1) : rep
}

/** Quita lo que el cerebro no debe decir en voz alta (marcas, pensamientos sueltos). */
export function cleanSay(text: string): string {
  return fixUsted(
    text
      .replace(/<think>[\s\S]*?<\/think>/g, '')
      .replace(/[*_#`]+/g, '')
      .replace(/\s+/g, ' ')
      .trim()
  )
}
