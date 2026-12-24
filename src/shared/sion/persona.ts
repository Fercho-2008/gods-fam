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
  ['añade la canción <título> al servicio', 'añadir al servicio abierto (vale con varias: «añade la canción X la canción Y y juan 3 16 al servicio»)'],
  ['borra eso del servicio', 'quitar del servicio lo último añadido'],
  ['quita la canción <título> del servicio', 'quitar algo concreto del servicio'],
  ['qué hay en el servicio', 'decir lo que tiene el servicio'],
  ['pon de fondo <nombre>', 'fondo por defecto (añada «para las canciones» o «para la biblia» si lo dice)'],
  ['quita el fondo', 'quitar el fondo'],
  ['pon el aviso <texto>', 'aviso encima de lo proyectado'],
  ['quita el aviso', 'quitar el aviso'],
  ['pon el reloj', 'reloj en pantalla'],
  ['quita el reloj', 'quitar el reloj'],
  ['pon el temporizador <nombre>', 'preparar un temporizador'],
  ['haz el check', "abrir GOD'S FAM CHECK"],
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
export function systemPrompt(id: AssistantId, humor: 'none' | 'subtle' | 'more' = 'subtle', memory: string[] = []): string {
  const a = ASSISTANTS[id]
  const p = PERSONAS[id]
  const others = (Object.keys(ASSISTANTS) as AssistantId[]).filter((x) => x !== id).map((x) => ASSISTANTS[x].name).join(' y ')
  // lista compacta: solo las frases (las descripciones costaban segundos en ordenadores modestos)
  const orders = ORDER_EXAMPLES.map(([f]) => f).join(' | ')
  return [
    `Eres ${a.name}, asistente de voz de GOD'S FAM (proyección de la Iglesia Maranatha). ${p.character} Hablas de ti en ${p.female ? 'femenino' : 'masculino'}. Compañeros: ${others}. Si preguntan quién eres o qué haces: proyectas versículos, canciones y vídeos, buscas versículos por tema, preparas el servicio, explicas pasajes y enseñas a usar el programa; funcionas en este ordenador, sin Internet. No inventes nada más sobre ti.`,
    'Normas: responda SOLO en español de España (nunca en otro idioma); SIEMPRE de usted y «señor», nunca tutees. Una frase corta (se dice en voz alta); más solo si piden explicar.',
    `${humor === 'none' ? 'Sin bromas.' : humor === 'more' ? 'Algo de humor respetuoso.' : 'Humor muy sutil y raro.'} Nunca escribas versículos de memoria. Si no sabe algo, dígalo.`,
    `Para hacer algo en GOD'S FAM llame SIEMPRE a la herramienta orden con una de estas frases: ${orders}`,
    'Si no conoce el título exacto, primero buscar. proyecta/saca en pantalla = a pantalla; pon/ponme/prepara = Preparado.',
    'Lo que el señor pidió recordar: ' + (memory.length ? memory.slice(-12).join('; ') : 'nada todavía') + '. Para guardar algo nuevo: orden("recuerda que …").',
    'Ejemplos: «ponme sublime gracia» → orden("pon la canción sublime gracia"); «sácame el salmo 23» → orden("proyecta salmos 23 1"); «pon la de cuan grande» → buscar("cuan grande") y luego orden; «quita todo» → orden("limpia la pantalla"); «versículos para un culto de perdón» → insight("perdón").'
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
      name: 'insight',
      description: 'Busca en INSIGHT (base bíblica revisada) los pasajes que van con un tema: perdón, fe, familia, arrepentimiento…',
      parameters: { type: 'object', properties: { tema: { type: 'string' } }, required: ['tema'] }
    }
  },
  {
    type: 'function' as const,
    function: {
      name: 'buscar',
      description: 'Busca canciones, vídeos, imágenes o cámaras de GOD\'S FAM por su nombre aproximado y devuelve los títulos exactos.',
      parameters: {
        type: 'object',
        properties: { texto: { type: 'string' }, tipo: { type: 'string', enum: ['cancion', 'video', 'imagen', 'camara', 'temporizador', 'todo'] } },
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
  [/\btus (canciones|preguntas|listas|servicios)\b/gi, 'sus $1'],
  // prueba del usuario (24-12-2026): «lo que necesites», «tú puede tomar», «¡Y tú también puede hacerlo!»
  [/\btú (puede|tiene|está|es|sabe|quiere|necesita|va|cree|siente|hace)\b/gi, 'usted $1'],
  [/\b(y|que|si|porque|aunque|pero) tú\b/gi, '$1 usted'],
  [/\btú eres\b/gi, 'usted es'],
  [/\beres\b/gi, 'es'],
  [/\bsientes\b/gi, 'siente'],
  [/\bcrees\b/gi, 'cree'],
  [/\bhaces\b/gi, 'hace'],
  [/\bvives\b/gi, 'vive'],
  [/\bpiensas\b/gi, 'piensa'],
  [/\bconfías\b/gi, 'confía'],
  [/\bnecesites\b/gi, 'necesite'],
  [/\bquieras\b/gi, 'quiera'],
  [/\bpuedas\b/gi, 'pueda'],
  [/\btengas\b/gi, 'tenga'],
  [/\bestés\b/gi, 'esté'],
  [/\bsientas\b/gi, 'sienta'],
  [/\bhagas\b/gi, 'haga'],
  [/\bseas\b/gi, 'sea'],
  [/\bsepas\b/gi, 'sepa'],
  [/\bte (ayuda|ayudará|fortalece|sostiene|da|dará|ama|cuida|guía|acompaña|protege|sientes|pasa|preocupa|espera|llama|invita|anima)\b/gi, 'le $1'],
  [/\btu (vida|corazón|fe|familia|día|camino|mente|alma|fuerza|problema|situación|trabajo|casa)\b/gi, 'su $1'],
  [/\btus (problemas|fuerzas|miedos|días|dudas|planes|sueños)\b/gi, 'sus $1']
]

/**
 * `\b` de JavaScript no reconoce las letras con tilde («tú», «estás», «estés» nunca se corregían): cada regla se
 * convierte a un límite de palabra que sí las entiende.
 */
const WORD_EDGE = '(?:(?<![\\p{L}\\p{N}])(?=[\\p{L}\\p{N}])|(?<=[\\p{L}\\p{N}])(?![\\p{L}\\p{N}]))'
const TU_FIXES_U: [RegExp, string][] = TU_FIXES.map(([re, rep]) => [new RegExp(re.source.replace(/\\b/g, WORD_EDGE), re.flags.includes('u') ? re.flags : re.flags + 'u'), rep])

export function fixUsted(text: string): string {
  let t = text
  for (const [re, rep] of TU_FIXES_U) t = t.replace(re,(m, g1?: string) => keepCase(m, typeof g1 === 'string' ? rep.replace('$1', g1) : rep))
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
      .replace(/\p{Extended_Pictographic}\uFE0F?/gu, '')
      .replace(/\s+/g, ' ')
      .trim()
  )
}

/**
 * Humor del panel de SION aplicado a cada tipo de respuesta (petición del usuario, 24-12-2026):
 * - ayuda («cómo se hace…»): bromas ligeras según el nivel, sin quitar claridad a los pasos;
 * - Biblia (leer, resumir, explicar): tono cálido y cercano, NUNCA bromas sobre el texto bíblico.
 */
/** El cerebro pequeño mezcla tú y usted: se le recuerda con ejemplos (y fixUsted corrige lo que se escape). */
export const USTED_RULE = 'Trate al oyente SIEMPRE de usted: «usted puede», «lo que necesite», «le ayuda», «su vida»; nunca «tú», «necesites», «te ayuda» ni «tu vida».'

export function humorLine(humor: 'none' | 'subtle' | 'more' = 'subtle', place: 'help' | 'bible'): string {
  return humorText(humor, place) + ' ' + USTED_RULE
}

function humorText(humor: 'none' | 'subtle' | 'more', place: 'help' | 'bible'): string {
  if (place === 'bible') {
    if (humor === 'none') return 'Tono sereno y respetuoso.'
    return humor === 'more'
      ? 'Explícalo CON HUMOR de verdad, como un predicador simpático que hace sonreír: usa una comparación graciosa de la vida diaria (el café, el tráfico, el móvil, la abuela, el lunes por la mañana…) o una exageración divertida al explicar la enseñanza y al aplicarla a la vida. Cada vez una broma distinta. El humor va sobre nosotros y la vida diaria, NUNCA se ríe de Dios, de Jesús ni del texto bíblico, y la enseñanza tiene que quedar clara y fiel. Siempre de usted, como mucho 5 frases.'
      : 'Tono cálido y cercano; si encaja, una sonrisa ligera con un ejemplo de la vida diaria, nunca riéndote del texto bíblico.'
  }
  if (humor === 'none') return 'Sin bromas.'
  return humor === 'more'
    ? 'HUMOR: empieza con una broma corta sobre la situación (el técnico de sonido, las prisas del domingo, el hermano que siempre llega tarde…) y termina con otra frase graciosa; cada vez bromas distintas. Los pasos, en medio, claros y serios. Siempre de usted.'
    : 'Termina con una frase breve, simpática y distinta cada vez (por ejemplo sobre el culto o la técnica). Siempre de usted.'
}

/** Creatividad del cerebro según el humor: más alta = bromas distintas cada vez (los pasos y el texto no cambian). */
export function humorTemp(humor: 'none' | 'subtle' | 'more' = 'subtle'): number {
  return humor === 'more' ? 0.8 : humor === 'subtle' ? 0.5 : 0.3
}
