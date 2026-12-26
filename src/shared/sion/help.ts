/**
 * Ayuda del programa para SION: «¿cómo se hace…?» se contesta con pasos A MANO, con los nombres reales de los
 * botones y menús (revisados en el código: Toolbar, TitleBar, LibraryPanel, SongEditor, SettingsDialog…).
 * El cerebro solo puede explicar lo que pone aquí; así no se inventa botones que no existen.
 * Al cambiar la interfaz, actualizar este texto.
 */
import { norm } from './interpret'
import { humorLine, USTED_RULE } from './persona'

export interface HelpTopic {
  id: string
  title: string
  /** palabras que lo identifican (sin acentos) */
  keys: string[]
  steps: string
}

export const HELP_ABOUT =
  'GOD\'S FAM es el programa de proyección de la Iglesia Maranatha: proyecta canciones, versículos, imágenes, vídeos, ' +
  'presentaciones, cámaras, alertas y temporizadores en la pantalla de la iglesia, sin Internet. SION es su asistente de voz: ' +
  'obedece órdenes («proyecta Juan 3:16», «siguiente», «pon el logo»), busca versículos por tema con INSIGHT, prepara el servicio, ' +
  'lee y explica versículos y responde a cómo se usa el programa. Funciona sin Internet, en este ordenador.'

export const HELP_TOPICS: HelpTopic[] = [
  {
    id: 'cancion-nueva', title: 'Crear una canción',
    keys: ['cancion', 'canciones', 'letra', 'crear', 'nueva', 'anadir', 'escribir', 'meter'],
    steps: 'Pulse «Nueva canción» en la barra de arriba (o Ctrl+Mayús+N). Escriba el título y, en «Letra y diapositivas», pegue o escriba la letra. ' +
      'Cada línea en blanco corta una diapositiva nueva. Puede poner una línea con el nombre de la sección (Coro, Estrofa 1, Puente) para etiquetarla. ' +
      'A la derecha ve la vista previa. Pulse «Guardar». La canción queda en la pestaña Canciones de la biblioteca.'
  },
  {
    id: 'cancion-editar', title: 'Editar una canción o dividirla en diapositivas',
    keys: ['editar', 'cambiar', 'corregir', 'dividir', 'diapositivas', 'cortar', 'partir', 'separar', 'cancion', 'letra', 'orden', 'estrofas', 'coro'],
    steps: 'En la pestaña Canciones, elija la canción y pulse «Editar» (o clic derecho y Editar). En «Letra y diapositivas» deje una línea en blanco donde quiera cortar, ' +
      'o use el botón de cortar en la posición del cursor; también puede limitar las líneas por diapositiva. ' +
      'En «Orden al proyectar» escriba las secciones separadas por comas (por ejemplo: Estrofa 1, Coro, Estrofa 2, Coro) o pulse sus botones. Pulse «Guardar».'
  },
  {
    id: 'proyectar-cancion', title: 'Proyectar una canción',
    keys: ['proyectar', 'poner', 'cancion', 'mostrar', 'pantalla', 'directo'],
    steps: 'Pulse «Proyectar» a la derecha de la barra para encender la pantalla de la iglesia (o F5). En la pestaña Canciones haga clic en la canción: aparece en Preparado. ' +
      'Elija la diapositiva y pulse «Enviar a directo» (el botón grande del centro) o Intro. Con doble clic en la canción se proyecta directamente. Para avanzar use la flecha derecha, la barra espaciadora o AvPág; para volver, la flecha izquierda.'
  },
  {
    id: 'versiculo', title: 'Proyectar un versículo',
    keys: ['versiculo', 'biblia', 'cita', 'pasaje', 'proyectar', 'poner', 'buscar', 'capitulo'],
    steps: 'Abra la pestaña Biblia. Escriba la cita en el cuadro (por ejemplo «Juan 3:16»): el libro se completa solo, y con Espacio pasa al capítulo y al versículo. ' +
      'Pulse Intro para proyectarlo directamente, o elija los versículos en las listas (Mayús+clic para un rango) y pulse «Proyectar ahora» o «Añadir al servicio». ' +
      'Las pestañas de arriba cambian la traducción. Si escribe palabras sueltas, busca esas palabras en la Biblia.'
  },
  {
    id: 'insight', title: 'Buscar versículos por tema (INSIGHT)',
    keys: ['tema', 'insight', 'versiculos sobre', 'temas', 'buscar', 'tematica'],
    steps: 'En la pestaña Biblia pulse el botón dorado «INSIGHT». Escriba un tema (perdón, fe, arrepentimiento…) y verá pasajes revisados con una explicación corta. ' +
      'Puede añadirlos al servicio desde ahí. También puede pedírmelo a mí: «versículos sobre el perdón».'
  },
  {
    id: 'servicio', title: 'Preparar el servicio (orden del culto)',
    keys: ['servicio', 'culto', 'orden', 'lista', 'preparar', 'anadir', 'agregar', 'programa'],
    steps: 'El panel Servicio (a la izquierda) es la lista del culto. Para añadir algo, arrástrelo desde la biblioteca al servicio, o use el botón «Añadir al servicio» de cada pestaña, ' +
      'o el menú Insertar (Canción, Versículo bíblico, Imagen / vídeo, Presentación, Cámara, Temporizador, Alerta, Diapositiva de texto). ' +
      'Arrastre los elementos para cambiar el orden; Supr quita el seleccionado y Ctrl+D lo duplica. Ctrl+Z deshace. Todo se guarda solo.'
  },
  {
    id: 'servicio-nuevo', title: 'Servicio nuevo, abrir o borrar servicios',
    keys: ['servicio', 'nuevo', 'abrir', 'anterior', 'borrar', 'eliminar', 'renombrar', 'papelera', 'recuperar'],
    steps: '«Nuevo servicio» en la barra (Ctrl+N) empieza uno nuevo; el anterior queda guardado. Para abrir otro: menú Archivo > «Abrir servicio…» (Ctrl+O). ' +
      'Para renombrarlo, doble clic en su nombre o F2. Lo borrado va a la papelera: menú Editar > «Papelera (recuperar lo borrado)…» y se recupera desde ahí.'
  },
  {
    id: 'fondo', title: 'Poner un fondo',
    keys: ['fondo', 'fondos', 'imagen', 'detras', 'cambiar', 'poner'],
    steps: 'Pulse «Fondo» en la barra (a la derecha) y elija uno. Para tener más fondos, abra la pestaña Fondos de la biblioteca y añada imágenes o vídeos. ' +
      'Con clic derecho puede elegir si es para canciones o para versículos. Los vídeos de fondo van siempre sin sonido.'
  },
  {
    id: 'video', title: 'Poner un vídeo o una imagen',
    keys: ['video', 'videos', 'imagen', 'imagenes', 'foto', 'medios', 'sonido', 'reproducir'],
    steps: 'Abra la pestaña Medios y elija Vídeos o Imágenes en el lateral. Añada el archivo con «Añadir…». Haga clic para verlo en Preparado y pulse «Proyectar ahora» o «Enviar a directo». ' +
      'Los vídeos de esta pestaña sí tienen sonido; debajo de En directo tiene pausa y volumen. Con clic derecho elige si se repite o se reproduce una vez.'
  },
  {
    id: 'presentacion', title: 'Proyectar un PowerPoint o un PDF',
    keys: ['powerpoint', 'pdf', 'presentacion', 'diapositivas', 'importar', 'ppt'],
    steps: 'Abra la pestaña Presentaciones y pulse «Importar PowerPoint o PDF…». Elija el archivo y espere a que se convierta (para PowerPoint hace falta tenerlo instalado). ' +
      'Después haga clic en la presentación, elija la diapositiva y pulse «Proyectar ahora» o «Añadir al servicio».'
  },
  {
    id: 'camara', title: 'Proyectar una cámara u OBS',
    keys: ['camara', 'camaras', 'capturadora', 'obs', 'fuente', 'fuentes', 'webcam', 'directo'],
    steps: 'Abra la pestaña Medios y, en el lateral, «Fuentes». Pulse «Nueva fuente…» y elija la cámara o capturadora. ' +
      'Para OBS, en OBS pulse antes «Iniciar cámara virtual». Luego elija la fuente y pulse «Proyectar ahora» o «Añadir al servicio».'
  },
  {
    id: 'alerta', title: 'Poner un aviso o alerta en pantalla',
    keys: ['alerta', 'alertas', 'aviso', 'mensaje', 'anuncio', 'texto', 'pasando'],
    steps: 'Pulse el botón de alertas de la barra (a la derecha) o abra la pestaña Alertas. Pulse «Nueva», escriba el mensaje y elija si pasa por la pantalla o se queda fijo. ' +
      'Pulse «Mostrar en pantalla». Para quitarla, «Quitar de la pantalla».'
  },
  {
    id: 'reloj', title: 'Mostrar el reloj',
    keys: ['reloj', 'hora'],
    steps: 'Pulse el botón del reloj en la barra (a la derecha) o menú Herramientas > «Mostrar u ocultar el reloj». Aparece en una esquina, encima de lo proyectado.'
  },
  {
    id: 'temporizador', title: 'Cuenta atrás o temporizador',
    keys: ['temporizador', 'cuenta atras', 'cronometro', 'tiempo', 'minutos', 'cuenta'],
    steps: 'Abra la pestaña Medios y, en el lateral, «Temporizadores». Pulse «Nuevo temporizador…», elija cuenta atrás, cronómetro o reloj y los minutos. ' +
      'Luego «Proyectar ahora» o «Añadir al servicio».'
  },
  {
    id: 'texto', title: 'Diapositiva de texto libre',
    keys: ['texto', 'diapositiva', 'anuncio', 'escribir', 'libre'],
    steps: 'En el panel Servicio pulse «Añadir una diapositiva de texto» (o menú Insertar > «Diapositiva de texto…»). Escriba el texto, elija la plantilla y pulse «Proyectar ahora» o guárdela en el servicio.'
  },
  {
    id: 'negro', title: 'Pantalla en negro, logo o limpiar',
    keys: ['negro', 'logo', 'limpiar', 'blanco', 'quitar', 'tapar', 'apagar', 'pantalla'],
    steps: 'En la barra, a la derecha: «Logo» muestra el logotipo (tecla L), «Negro» pone la pantalla en negro (B) y «Limpiar» quita el texto y deja el fondo (C). ' +
      'Pulse otra vez el mismo botón para volver. La tecla W pone la pantalla en blanco. En una emergencia, F9 pone negro al instante.'
  },
  {
    id: 'pantalla', title: 'Elegir la pantalla del proyector',
    keys: ['pantalla', 'proyector', 'segunda', 'monitor', 'salida', 'televisor', 'tele', 'configurar', 'hdmi'],
    steps: 'Abra «Ajustes» (Ctrl+,) y la pestaña «Pantallas». Elija en qué pantalla sale la proyección y, si quiere, una pantalla de escenario. ' +
      'Después pulse «Proyectar» en la barra (F5). Puede guardar la configuración en «Perfiles de pantalla».'
  },
  {
    id: 'letra', title: 'Cambiar la letra, el tamaño o la posición del texto',
    keys: ['letra', 'fuente', 'tamano', 'grande', 'pequena', 'posicion', 'arriba', 'abajo', 'estilo', 'contorno', 'transicion', 'tipografia'],
    steps: 'Abra «Ajustes» > «General». Ahí elige la letra de canciones y de versículos, el estilo (con contorno negro, limpio o sobre franja oscura), el tamaño máximo, ' +
      'la posición del texto (arriba, centro o abajo), los versículos por diapositiva y la transición. Para estilos distintos por canción use las plantillas (menú Configuración > «Plantillas de texto…»).'
  },
  {
    id: 'copia', title: 'Copias de seguridad',
    keys: ['copia', 'seguridad', 'backup', 'guardar', 'restaurar', 'perder'],
    steps: 'Todo se guarda solo. El botón «Copia» de la barra (Ctrl+Mayús+B) crea además una copia de seguridad. Las copias se gestionan en «Ajustes» > «Copias».'
  },
  {
    id: 'movil', title: 'Controlar desde el móvil (Sunday)',
    keys: ['movil', 'telefono', 'sunday', 'qr', 'remoto', 'mando', 'celular'],
    steps: 'Pulse «Sunday» en la barra. Escanee el código QR con el móvil conectado al mismo Wi-Fi y escriba el PIN que aparece. Desde el móvil puede pasar diapositivas y proyectar.'
  },
  {
    id: 'check', title: 'Comprobar que todo está listo (Check)',
    keys: ['check', 'comprobar', 'revisar', 'listo', 'funciona', 'problema'],
    steps: 'Pulse «Check» en la barra (Ctrl+K). Comprueba pantallas, vídeos, cámaras, Biblias y el estado del ordenador, y dice qué hay que arreglar antes del culto.'
  },
  {
    id: 'ensayo', title: 'Ensayar sin que lo vea el público',
    keys: ['ensayo', 'ensayar', 'practicar', 'probar'],
    steps: 'Pulse «Ensayo» en la barra. Puede recorrer el servicio y la pantalla de la iglesia no cambia. Pulse «Terminar» para volver.'
  },
  {
    id: 'buscar', title: 'Buscar cualquier cosa',
    keys: ['buscar', 'encontrar', 'busqueda'],
    steps: 'Pulse «Buscar» en la barra (Ctrl+Espacio) y escriba: busca a la vez canciones, versículos, medios y presentaciones.'
  },
  {
    id: 'sion', title: 'Usar a SION, el asistente de voz',
    keys: ['sion', 'asistente', 'voz', 'microfono', 'hablar', 'avanzado', 'activar', 'cascos'],
    steps: 'Pulse el icono de SION en la barra para abrir su panel: ahí se enciende, se elige el micrófono, los cascos, la voz y el modo avanzado (el que conversa, explica y prepara el servicio). ' +
      'Para hablarme diga «Oye SION» o pulse «Hablar». Respondo solo por los cascos elegidos.'
  },
  {
    id: 'atajos', title: 'Atajos de teclado',
    keys: ['atajos', 'teclado', 'teclas', 'tecla'],
    steps: 'Pulse F1 o menú Ayuda > «Atajos de teclado» para verlos todos. Los principales: F5 proyectar, Intro enviar a directo, flechas para pasar, B negro, L logo, C limpiar, F9 emergencia.'
  }
]

/** «¿Cómo se hace…?», «¿cómo puedo…?», «explícame cómo…», «¿dónde está…?», «¿para qué sirve…?». */
const HOW_RE = /^(?:(?:oye |dime |sion )?(?:me )?(?:explicas|explicame|explica|puedes explicarme|me puedes decir|dime|ensename)?\s*)?(como (?:se |puedo |hago |hacemos |tengo que |debo |podria )?|donde (?:esta|se|puedo|encuentro|pongo)|para que sirve|que hace (?:el|la) (?:boton|pestana|opcion))\s*(.+)$/

/** La frase pregunta cómo hacer algo en el programa (devuelve el «algo»), o null. */
export function howToQuestion(text: string): string | null {
  const t = norm(text).replace(/[¿?]/g, '').trim()
  const m = HOW_RE.exec(t)
  if (!m) return null
  const what = m[2].trim()
  if (what.split(' ').length < 1 || what.length < 3) return null
  // «cómo estás», «cómo te llamas», «cómo va»: conversación, no ayuda
  if (/^(estas|esta usted|te llamas|se llama|te va|va|andas|te encuentras|te sientes)\b/.test(what)) return null
  return what
}

/** Los temas de ayuda que mejor encajan con la pregunta (el primero, el mejor). */
export function findHelp(question: string, max = 2): HelpTopic[] {
  const words = norm(question).split(' ').filter((w) => w.length > 2)
  const stem = (w: string): string => w.replace(/(es|s)$/, '')
  const scored = HELP_TOPICS.map((tp) => {
    let s = 0
    const title = norm(tp.title)
    for (const w of words) {
      const sw = stem(w)
      for (const k of tp.keys) if (k.includes(' ') ? norm(question).includes(k) : stem(k) === sw || (sw.length >= 5 && stem(k).startsWith(sw))) s += 2
      if (title.includes(w)) s += 1
    }
    return { tp, s }
  }).filter((x) => x.s > 0)
  scored.sort((a, b) => b.s - a.s)
  if (!scored.length) return []
  const best = scored[0].s
  return scored.filter((x) => x.s >= best * 0.6).slice(0, max).map((x) => x.tp)
}

/** Para el cerebro: instrucciones fijas (se reutilizan entre preguntas). */
/**
 * Instrucciones de la ayuda. Con el cerebro grande (PC de la iglesia) el humor lo inventa él (`brainHumor`); con el
 * pequeño casi nunca lo hacía, así que allí la broma la pone helpQuip (lista escrita a mano).
 */
export function helpSystemPrompt(humor: 'none' | 'subtle' | 'more' = 'subtle', brainHumor = false): string {
  return (brainHumor ? humorLine(humor, 'help') + ' ' : '') + USTED_RULE + ' Eres SION, el asistente de GOD\'S FAM. Explicas cómo usar el programa A MANO, paso a paso, con claridad, como un buen profesor. ' +
    'Hablas de usted, en español, con frases cortas y naturales (se van a decir en voz alta: sin listas con guiones, sin asteriscos ni títulos; ' +
    'puedes decir «primero», «después», «por último»). Usa SOLO la información de la ayuda que se te da: no inventes botones, menús ni funciones. ' +
    'Si la ayuda no responde a la pregunta, dilo con sinceridad y sugiere lo más parecido. No digas que el usuario me lo pida por voz salvo que lo pregunte.'
}

export function helpUserMessage(question: string, topics: HelpTopic[]): string {
  const ctx = topics.length ? topics.map((t) => `${t.title}: ${t.steps}`).join('\n') : '(no hay ningún tema de ayuda sobre esto)'
  return `Ayuda del programa:\n${ctx}\n\nPregunta: ${question}`
}

/** Sin cerebro: la respuesta es directamente la ayuda. */
export function helpPlain(topics: HelpTopic[]): string {
  if (!topics.length) return 'No tengo ayuda sobre eso. Pulse F1 para ver los atajos, o pregúnteme de otra forma: «cómo proyecto un versículo», «cómo pongo un fondo».'
  return topics[0].steps
}

/**
 * Frases graciosas para terminar una explicación (el cerebro pequeño casi nunca hace la broma aunque se le pida):
 * se elige UNA al azar, distinta de las últimas. Con «sutil», una de cada dos veces; con «algo más», siempre.
 */
export const HELP_QUIPS = [
  'Y listo. Ni el técnico de sonido lo habría hecho más rápido.',
  'Así de fácil. Más fácil que conseguir sitio en primera fila un domingo.',
  'Hecho. Si algo falla, siempre podemos echarle la culpa al cable HDMI.',
  'Ya está. Ahora solo falta que el predicador no cambie el orden a última hora.',
  'Sencillo, ¿verdad? Más que afinar la guitarra del grupo de alabanza.',
  'Y ya. El hermano que siempre pregunta «¿esto cómo va?» estaría orgulloso.',
  'Listo. Esto se hace antes de que termine el primer café del domingo.',
  'Hecho. Con esto ya puede presumir de técnico en la próxima reunión.',
  'Así queda. Y sin tocar ni un solo cable, que eso ya es un milagro pequeñito.',
  'Ya lo tiene. Ni el proyector se lo esperaba.',
  'Y fin. Más rápido que el «amén» del hermano de la última fila.',
  'Listo. Si se le olvida, aquí estaré, que yo no me canso.'
]
let lastQuips: number[] = []

export function helpQuip(humor: 'none' | 'subtle' | 'more' = 'subtle', rnd: () => number = Math.random): string {
  if (humor === 'none' || (humor === 'subtle' && rnd() < 0.5)) return ''
  const free = HELP_QUIPS.map((_, i) => i).filter((i) => !lastQuips.includes(i))
  const i = free[Math.floor(rnd() * free.length)] ?? 0
  lastQuips = [i, ...lastQuips].slice(0, 5)
  return HELP_QUIPS[i]
}
