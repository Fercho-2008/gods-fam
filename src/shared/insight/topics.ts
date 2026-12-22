/**
 * GOD'S FAM INSIGHT — base temática bíblica (paquete «base», revisión 1, 22-12-2026).
 *
 * Cómo está hecha y cómo ampliarla:
 * - Cada tema tiene un nombre, «alias» (formas equivalentes de decir lo mismo), «claves» (situaciones e ideas que lo
 *   evocan, pesan menos) y relaciones con otros temas: `eq` equivalente, `rel` relacionado, `sub` subtema.
 * - Cada pasaje: [cita, nivel, tipo, explicación].
 *   Nivel 1 = muy relacionado (lo enseña o lo narra directamente), 2 = relacionado, 3 = relación complementaria.
 *   Tipo: e = enseñanza explícita · r = relato · o = oración o salmo · p = promesa · a = aplicación temática (relación indirecta).
 * - La explicación solo describe lo que dice el texto. Si el contexto es otro (p. ej. una promesa dirigida a Israel), se dice.
 * - NUNCA se guarda aquí texto bíblico: el texto sale siempre de la Biblia instalada.
 * - Las citas siguen la numeración habitual (la de la RVR60). Las pruebas comprueban que todas existen en las Biblias.
 * - Para añadir temas revisados en el futuro basta con otro paquete en `INSIGHT_PACKS` (engine.ts los une).
 */
export type Relation = 'eq' | 'rel' | 'sub'
export type Nature = 'e' | 'r' | 'o' | 'p' | 'a'
export type PassageDef = [ref: string, level: 1 | 2 | 3, nature: Nature, why: string]

export interface TopicDef {
  id: string
  name: string
  aliases: string[]
  keys?: string[]
  related?: Array<[id: string, kind: Relation]>
  passages: PassageDef[]
}

export interface InsightPack {
  id: string
  revision: number
  title: string
  topics: TopicDef[]
}

const topics: TopicDef[] = [
  {
    id: 'arrepentimiento',
    name: 'Arrepentimiento',
    aliases: ['arrepentimiento', 'arrepentirse', 'arrepentido', 'arrepentida'],
    keys: ['reconocer el pecado', 'cambiar de vida', 'dejar el pecado', 'apartarse del mal', 'pecado', 'culpa'],
    related: [['conversion', 'eq'], ['volver-a-dios', 'eq'], ['confesion', 'rel'], ['perdon', 'rel'], ['humildad', 'rel'], ['misericordia', 'rel'], ['restauracion', 'rel']],
    passages: [
      ['Lc 15:11-32', 1, 'r', 'Parábola del hijo pródigo: el hijo reconoce «he pecado», decide volver a su padre y es recibido con perdón y fiesta.'],
      ['Sal 51:1-19', 1, 'o', 'Según su encabezado, oración de David después de su pecado con Betsabé: reconoce su culpa y pide perdón y un corazón limpio.'],
      ['Lc 19:1-10', 1, 'r', 'Zaqueo promete dar la mitad de sus bienes a los pobres y devolver cuatro veces lo defraudado; Jesús dice que la salvación ha llegado a esa casa.'],
      ['Ez 18:30-32', 1, 'e', 'Llamado a convertirse y apartarse de las transgresiones; Dios dice que no quiere la muerte del que muere.'],
      ['Hch 3:19', 1, 'e', 'Pedro llama a arrepentirse y convertirse para que los pecados sean borrados.'],
      ['Mt 4:17', 1, 'e', 'Jesús comienza a predicar: «Arrepentíos, porque el reino de los cielos se ha acercado».'],
      ['Jl 2:12-13', 2, 'e', 'Llamado a volver a Dios de todo corazón, «rasgad vuestro corazón», porque Dios es misericordioso.'],
      ['Lc 15:1-10', 2, 'r', 'Parábolas de la oveja y la moneda perdidas: hay gozo en el cielo por un pecador que se arrepiente.'],
      ['2Co 7:9-10', 2, 'e', 'La tristeza que es según Dios produce arrepentimiento para salvación.'],
      ['Jon 3:1-10', 2, 'r', 'Nínive cree a Dios, ayuna y se aparta de su mal camino; Dios no envía el castigo anunciado.'],
      ['2Cr 7:14', 3, 'p', 'Promesa dada a Israel en la dedicación del templo: si el pueblo se humilla, ora y se convierte, Dios perdonará.']
    ]
  },
  {
    id: 'conversion',
    name: 'Conversión y nuevo nacimiento',
    aliases: ['conversion', 'convertirse', 'nuevo nacimiento', 'nacer de nuevo', 'nueva criatura', 'nueva vida', 'transformacion'],
    keys: ['cambio de vida', 'vida nueva', 'empezar de nuevo', 'corazon nuevo'],
    related: [['arrepentimiento', 'eq'], ['salvacion', 'rel'], ['bautismo', 'rel'], ['espiritu-santo', 'rel']],
    passages: [
      ['Jn 3:3-7', 1, 'e', 'Jesús a Nicodemo: el que no nace de nuevo no puede ver el reino de Dios.'],
      ['2Co 5:17', 1, 'e', 'Si alguno está en Cristo, es una nueva criatura: lo viejo pasó.'],
      ['Hch 9:1-19', 1, 'r', 'Saulo, que perseguía a los cristianos, encuentra a Jesús en el camino a Damasco, recobra la vista y es bautizado.'],
      ['Lc 19:1-10', 1, 'r', 'El encuentro con Jesús lleva a Zaqueo a un cambio visible de conducta.'],
      ['Ez 36:26-27', 2, 'p', 'Promesa a Israel: Dios dará un corazón nuevo y pondrá su Espíritu dentro de ellos.'],
      ['Ro 12:2', 2, 'e', 'No conformarse a este mundo, sino transformarse por la renovación del entendimiento.'],
      ['Ef 4:22-24', 2, 'e', 'Despojarse del viejo hombre y vestirse del nuevo, creado según Dios.'],
      ['Hch 3:19', 2, 'e', 'Llamado a arrepentirse y convertirse.']
    ]
  },
  {
    id: 'volver-a-dios',
    name: 'Volver a Dios',
    aliases: ['volver a dios', 'regresar a dios', 'volver al senor', 'acercarse a dios', 'alejado de dios', 'apartado de dios', 'descarriado', 'reconciliarse con dios'],
    keys: ['volver', 'regresar', 'lejos de dios', 'apartado', 'perdido', 'oveja perdida'],
    related: [['arrepentimiento', 'eq'], ['reconciliacion', 'rel'], ['misericordia', 'rel'], ['restauracion', 'rel']],
    passages: [
      ['Lc 15:11-32', 1, 'r', 'El hijo pródigo vuelve a casa y el padre corre a su encuentro.'],
      ['Lc 15:3-7', 1, 'r', 'El pastor busca la oveja perdida hasta encontrarla y se alegra al traerla de vuelta.'],
      ['Os 14:1-4', 1, 'e', 'Llamado a Israel: «Vuelve a Jehová tu Dios»; Dios promete sanar su rebelión y amarlos de pura gracia.'],
      ['Mal 3:7', 1, 'e', '«Volveos a mí, y yo me volveré a vosotros», dice Jehová.'],
      ['Stg 4:8', 1, 'e', 'Acercaos a Dios, y él se acercará a vosotros.'],
      ['Is 55:6-7', 1, 'e', 'Buscad a Jehová mientras puede ser hallado; el impío que vuelva a él hallará misericordia y perdón.'],
      ['Jer 3:22', 2, 'p', '«Convertíos, hijos rebeldes, y sanaré vuestras rebeliones».'],
      ['Lm 3:40', 2, 'e', 'Examinar los propios caminos y volver a Jehová.'],
      ['Jl 2:12-13', 2, 'e', 'Volver a Dios de todo corazón, porque es misericordioso y clemente.'],
      ['Jn 21:15-19', 3, 'r', 'Tras haberle negado (Juan 18), Pedro es preguntado tres veces por Jesús si le ama y recibe de nuevo una tarea.']
    ]
  },
  {
    id: 'confesion',
    name: 'Confesión del pecado',
    aliases: ['confesion', 'confesar', 'confesar el pecado', 'reconocer el pecado'],
    keys: ['pecado', 'culpa', 'esconder', 'callar'],
    related: [['arrepentimiento', 'rel'], ['perdon', 'rel'], ['humildad', 'rel']],
    passages: [
      ['1Jn 1:8-9', 1, 'e', 'Si confesamos nuestros pecados, Dios es fiel y justo para perdonarnos y limpiarnos.'],
      ['Sal 32:1-5', 1, 'o', 'El salmista sufre mientras calla; cuando confiesa su transgresión, Dios perdona su pecado.'],
      ['Pr 28:13', 1, 'e', 'El que encubre sus pecados no prosperará; el que los confiesa y se aparta alcanzará misericordia.'],
      ['Sal 51:1-19', 1, 'o', 'David reconoce delante de Dios: «yo reconozco mis rebeliones».'],
      ['Stg 5:16', 2, 'e', 'Confesaos vuestras ofensas unos a otros y orad unos por otros.'],
      ['Lc 18:9-14', 2, 'r', 'El publicano se reconoce pecador y pide misericordia; vuelve a casa justificado.']
    ]
  },
  {
    id: 'perdon',
    name: 'El perdón de Dios',
    aliases: ['perdon', 'perdon de dios', 'perdonar', 'perdonado', 'perdonados', 'remision de pecados'],
    keys: ['pecado', 'culpa', 'borrar', 'limpiar'],
    related: [['misericordia', 'rel'], ['gracia', 'rel'], ['confesion', 'rel'], ['perdonar-a-otros', 'sub'], ['reconciliacion', 'rel'], ['arrepentimiento', 'rel']],
    passages: [
      ['Sal 103:8-12', 1, 'o', 'Dios no nos trata conforme a nuestras maldades; aleja nuestras rebeliones como el oriente del occidente.'],
      ['Is 1:18', 1, 'p', '«Si vuestros pecados fueren como la grana, como la nieve serán emblanquecidos».'],
      ['1Jn 1:9', 1, 'e', 'Dios es fiel y justo para perdonar al que confiesa sus pecados.'],
      ['Ef 1:7', 1, 'e', 'En Cristo tenemos redención por su sangre, el perdón de pecados según las riquezas de su gracia.'],
      ['Mi 7:18-19', 2, 'e', 'Dios perdona la maldad y echará en lo profundo del mar todos nuestros pecados.'],
      ['Is 43:25', 2, 'p', 'Dios borra las rebeliones y no se acuerda de los pecados.'],
      ['Lc 7:36-50', 2, 'r', 'Una mujer pecadora unge los pies de Jesús; él le dice: «Tus pecados te son perdonados».'],
      ['Sal 32:1-5', 2, 'o', 'Bienaventurado aquel cuya transgresión ha sido perdonada.']
    ]
  },
  {
    id: 'perdonar-a-otros',
    name: 'Perdonar a los demás',
    aliases: ['perdonar a otros', 'perdonar al projimo', 'perdonar a mi hermano', 'perdonar ofensas', 'perdonar a los demas'],
    keys: ['rencor', 'ofensa', 'resentimiento', 'venganza', 'me hicieron dano', 'herida'],
    related: [['perdon', 'rel'], ['reconciliacion', 'rel'], ['amor', 'rel']],
    passages: [
      ['Mt 6:14-15', 1, 'e', 'Jesús enseña que el Padre perdona a quienes perdonan a los demás sus ofensas.'],
      ['Mt 18:21-35', 1, 'r', '«Hasta setenta veces siete» y la parábola del siervo que, perdonado, no quiso perdonar.'],
      ['Ef 4:31-32', 1, 'e', 'Perdonaos unos a otros, como Dios también os perdonó en Cristo.'],
      ['Col 3:13', 1, 'e', 'Soportaos y perdonaos unos a otros, de la manera que Cristo os perdonó.'],
      ['Gn 50:15-21', 2, 'r', 'José tranquiliza a los hermanos que le vendieron: «vosotros pensasteis mal contra mí, mas Dios lo encaminó a bien».'],
      ['Lc 23:33-34', 2, 'r', 'En la cruz Jesús ora: «Padre, perdónalos, porque no saben lo que hacen».']
    ]
  },
  {
    id: 'restauracion',
    name: 'Restauración',
    aliases: ['restauracion', 'restaurar', 'restaurado', 'restitucion', 'restituir', 'renovacion', 'recuperar lo perdido', 'restauracion de lo perdido'],
    keys: ['perdido', 'perdida', 'recuperar', 'empezar de nuevo', 'segunda oportunidad', 'heridas', 'roto'],
    related: [['esperanza', 'rel'], ['misericordia', 'rel'], ['promesas', 'rel'], ['sanidad', 'rel'], ['arrepentimiento', 'rel'], ['volver-a-dios', 'rel']],
    passages: [
      ['Jl 2:25-26', 1, 'p', '«Os restituiré los años que comió la oruga»: promesa de restitución al pueblo después del juicio.'],
      ['Job 42:10-12', 1, 'r', 'Después de orar Job por sus amigos, Dios cambia su situación y le da el doble de lo que tenía.'],
      ['Jn 21:15-19', 1, 'r', 'Tras las negaciones de Pedro (Juan 18), Jesús le pregunta tres veces si le ama y le encarga apacentar sus ovejas.'],
      ['Sal 51:10-12', 1, 'o', '«Vuélveme el gozo de tu salvación»: David pide un corazón limpio y la renovación de su espíritu.'],
      ['Sal 23:1-3', 2, 'o', 'El Señor como pastor que conforta (restaura) el alma.'],
      ['Jer 30:17', 2, 'p', 'Promesa a Israel: «Yo haré venir sanidad para ti, y sanaré tus heridas».'],
      ['1P 5:10', 2, 'p', 'Después de padecer un poco de tiempo, Dios mismo perfeccionará, afirmará y fortalecerá a los suyos.'],
      ['Lc 15:20-24', 2, 'r', 'El padre devuelve al hijo pródigo su lugar en la familia: vestido, anillo y fiesta.'],
      ['Am 9:14-15', 3, 'a', 'Promesa dirigida a Israel de volver del cautiverio y reedificar sus ciudades; aquí solo como relación temática.']
    ]
  },
  {
    id: 'fidelidad-de-dios',
    name: 'La fidelidad de Dios',
    aliases: ['fidelidad de dios', 'dios es fiel', 'dios fiel', 'fidelidad', 'la fidelidad de dios', 'dios cumple'],
    keys: ['fiel', 'cumplir', 'no falla', 'siempre'],
    related: [['presencia-de-dios', 'rel'], ['promesas', 'rel'], ['confianza', 'rel'], ['consuelo', 'rel'], ['ser-fiel', 'rel']],
    passages: [
      ['Lm 3:22-23', 1, 'o', 'Las misericordias de Jehová son nuevas cada mañana: «grande es tu fidelidad».'],
      ['Dt 7:9', 1, 'e', 'Jehová es Dios fiel, que guarda el pacto y la misericordia por mil generaciones.'],
      ['2Ti 2:13', 1, 'e', 'Si fuéremos infieles, él permanece fiel; no puede negarse a sí mismo.'],
      ['Jos 21:43-45', 1, 'r', 'Al entrar Israel en la tierra, no faltó ninguna de las buenas promesas de Jehová: todas se cumplieron.'],
      ['1Co 10:13', 2, 'e', 'Fiel es Dios, que no deja que seamos tentados más de lo que podemos resistir.'],
      ['Heb 10:23', 2, 'e', 'Mantengamos firme la esperanza, porque fiel es el que prometió.'],
      ['Sal 36:5', 2, 'o', 'La misericordia de Dios llega hasta los cielos y su fidelidad hasta las nubes.'],
      ['1Ts 5:24', 3, 'p', 'Fiel es el que os llama, el cual también lo hará.']
    ]
  },
  {
    id: 'presencia-de-dios',
    name: 'Dios no abandona: su presencia',
    aliases: ['dios no abandona', 'no me abandona', 'no te dejare', 'no te desamparare', 'dios esta conmigo', 'presencia de dios', 'dios con nosotros', 'dios no abandona a sus hijos'],
    keys: ['abandonar', 'abandonado', 'desamparo', 'soledad', 'solo', 'sola', 'olvidado', 'compania', 'cerca'],
    related: [['fidelidad-de-dios', 'rel'], ['consuelo', 'rel'], ['proteccion', 'rel'], ['confianza', 'rel'], ['miedo', 'rel'], ['perseverancia', 'rel']],
    passages: [
      ['Dt 31:6', 1, 'p', 'Moisés anima al pueblo: Jehová va contigo; no te dejará ni te desamparará.'],
      ['Heb 13:5-6', 1, 'p', 'Dios dijo: «No te desampararé, ni te dejaré»; por eso podemos decir «el Señor es mi ayudador».'],
      ['Is 41:10', 1, 'p', '«No temas, porque yo estoy contigo… siempre te sustentaré».'],
      ['Jos 1:9', 1, 'p', 'Esfuérzate y sé valiente, porque Jehová tu Dios estará contigo dondequiera que vayas.'],
      ['Mt 28:20', 1, 'p', 'Jesús promete a sus discípulos: «Yo estoy con vosotros todos los días, hasta el fin del mundo».'],
      ['Sal 23:4', 1, 'o', 'Aunque ande en valle de sombra de muerte, no temeré mal, porque tú estarás conmigo.'],
      ['Is 49:15-16', 2, 'p', '¿Se olvida la madre de su hijo? Aunque ella se olvide, «yo nunca me olvidaré de ti».'],
      ['Sal 27:10', 2, 'o', 'Aunque mi padre y mi madre me dejaran, Jehová me recogerá.'],
      ['Ro 8:38-39', 2, 'e', 'Nada podrá separarnos del amor de Dios que es en Cristo Jesús.'],
      ['Sal 139:7-10', 2, 'o', 'No hay lugar adonde huir de la presencia de Dios: allí también me guiará su mano.']
    ]
  },
  {
    id: 'consuelo',
    name: 'Consuelo en el dolor',
    aliases: ['consuelo', 'consolar', 'consolacion', 'tristeza', 'duelo', 'luto', 'dolor', 'aflicion', 'llanto'],
    keys: ['triste', 'llorar', 'sufrir', 'perdida de un ser querido', 'fallecimiento', 'muerte', 'corazon roto', 'quebrantado', 'angustia'],
    related: [['presencia-de-dios', 'rel'], ['esperanza', 'rel'], ['paz', 'rel'], ['sanidad', 'rel']],
    passages: [
      ['2Co 1:3-4', 1, 'e', 'El Dios de toda consolación nos consuela en todas nuestras tribulaciones.'],
      ['Mt 5:4', 1, 'p', 'Bienaventurados los que lloran, porque ellos recibirán consolación.'],
      ['Sal 34:18', 1, 'o', 'Cercano está Jehová a los quebrantados de corazón.'],
      ['Sal 147:3', 2, 'o', 'Él sana a los quebrantados de corazón y venda sus heridas.'],
      ['Ap 21:3-4', 2, 'p', 'Dios enjugará toda lágrima; ya no habrá muerte, ni llanto, ni dolor.'],
      ['Jn 14:27', 2, 'p', 'Jesús deja su paz: «No se turbe vuestro corazón, ni tenga miedo».'],
      ['Jn 11:32-36', 2, 'r', 'Ante la tumba de Lázaro, Jesús se conmueve y llora con los que lloran.'],
      ['1Ts 4:13-14', 3, 'e', 'No entristecerse como los que no tienen esperanza respecto a los que han muerto.']
    ]
  },
  {
    id: 'proteccion',
    name: 'La protección de Dios',
    aliases: ['proteccion', 'proteccion de dios', 'proteger', 'refugio', 'amparo', 'dios me guarda', 'cuidado de dios'],
    keys: ['peligro', 'enemigos', 'guardar', 'escudo', 'fortaleza', 'seguro'],
    related: [['presencia-de-dios', 'rel'], ['confianza', 'rel'], ['miedo', 'rel'], ['liberacion', 'rel']],
    passages: [
      ['Sal 91:1-16', 1, 'o', 'El que habita al abrigo del Altísimo: Dios como refugio y castillo frente al peligro.'],
      ['Sal 121:1-8', 1, 'o', 'Mi socorro viene de Jehová; él te guardará de todo mal.'],
      ['Sal 46:1-3', 1, 'o', 'Dios es nuestro amparo y fortaleza, nuestro pronto auxilio en las tribulaciones.'],
      ['Pr 18:10', 2, 'e', 'Torre fuerte es el nombre de Jehová; a él correrá el justo y será levantado.'],
      ['Dn 6:16-23', 2, 'r', 'Daniel en el foso: Dios envía su ángel y cierra la boca de los leones.'],
      ['2Ts 3:3', 2, 'p', 'Fiel es el Señor, que os afirmará y guardará del mal.']
    ]
  },
  {
    id: 'confianza',
    name: 'Confianza en Dios',
    aliases: ['confianza', 'confiar', 'confiar en dios', 'confianza en dios', 'fiarse de dios', 'encomendar'],
    keys: ['preocupacion', 'ansiedad', 'afan', 'inseguridad', 'futuro', 'no entiendo'],
    related: [['fe', 'rel'], ['paz', 'rel'], ['proteccion', 'rel'], ['provision', 'rel'], ['presencia-de-dios', 'rel']],
    passages: [
      ['Pr 3:5-6', 1, 'e', 'Fíate de Jehová de todo tu corazón y no te apoyes en tu propia prudencia.'],
      ['Sal 37:3-5', 1, 'o', 'Confía en Jehová y haz el bien; encomienda a Jehová tu camino, y él hará.'],
      ['Is 26:3-4', 1, 'p', 'Dios guarda en completa paz a quien persevera en él, porque en él ha confiado.'],
      ['Fil 4:6-7', 1, 'e', 'Por nada estéis afanosos; presentad vuestras peticiones a Dios y su paz guardará vuestros corazones.'],
      ['1P 5:7', 1, 'e', 'Echad toda vuestra ansiedad sobre él, porque él tiene cuidado de vosotros.'],
      ['Mt 6:25-34', 2, 'e', 'Jesús enseña a no afanarse: el Padre sabe lo que necesitamos.'],
      ['Sal 56:3-4', 2, 'o', 'En el día que temo, yo en ti confío.']
    ]
  },
  {
    id: 'fe',
    name: 'Fe',
    aliases: ['fe', 'creer', 'creer en dios', 'tener fe'],
    keys: ['creyente', 'dudas', 'duda', 'incredulidad'],
    related: [['confianza', 'rel'], ['salvacion', 'rel'], ['perseverancia', 'rel'], ['fe-en-pruebas', 'sub'], ['oracion', 'rel']],
    passages: [
      ['Heb 11:1-6', 1, 'e', 'La fe es la certeza de lo que se espera; sin fe es imposible agradar a Dios.'],
      ['Ro 10:17', 1, 'e', 'La fe viene por el oír, y el oír por la palabra de Dios.'],
      ['Ef 2:8-9', 1, 'e', 'Por gracia sois salvos por medio de la fe; es don de Dios.'],
      ['Gn 15:1-6', 1, 'r', 'Abram creyó a Jehová, y le fue contado por justicia.'],
      ['Mr 5:25-34', 2, 'r', 'La mujer que toca el manto de Jesús es sanada; él le dice: «tu fe te ha hecho salva».'],
      ['Mt 8:5-13', 2, 'r', 'Jesús se maravilla de la fe del centurión, que confía en que basta su palabra.'],
      ['Mr 11:22-24', 2, 'e', 'Jesús: «Tened fe en Dios».'],
      ['Mr 9:23-24', 3, 'r', 'Un padre ante Jesús: «Creo; ayuda mi incredulidad».']
    ]
  },
  {
    id: 'fe-en-pruebas',
    name: 'La fe en tiempos difíciles',
    aliases: ['fe en tiempos dificiles', 'tiempos dificiles', 'pruebas', 'prueba', 'tribulacion', 'tribulaciones', 'adversidad', 'sufrimiento'],
    keys: ['dificultades', 'crisis', 'problemas', 'persecucion', 'sufrir', 'momentos dificiles', 'perderlo todo'],
    related: [['perseverancia', 'rel'], ['fe', 'rel'], ['esperanza', 'rel'], ['consuelo', 'rel'], ['fidelidad-de-dios', 'rel'], ['presencia-de-dios', 'rel']],
    passages: [
      ['Stg 1:2-4', 1, 'e', 'Tener por sumo gozo las pruebas, porque la prueba de la fe produce paciencia.'],
      ['1P 1:6-7', 1, 'e', 'La fe probada en diversas pruebas es más preciosa que el oro.'],
      ['Ro 5:3-5', 1, 'e', 'La tribulación produce paciencia; la paciencia, prueba; y la prueba, esperanza.'],
      ['Hab 3:17-19', 1, 'o', 'Aunque falte la cosecha y el ganado, «con todo, yo me alegraré en Jehová».'],
      ['Job 1:20-22', 1, 'r', 'Después de perderlo todo, Job adora: «Jehová dio, y Jehová quitó; sea el nombre de Jehová bendito».'],
      ['Dn 3:16-18', 2, 'r', 'Los tres jóvenes ante el horno: Dios puede librarnos, «y si no», no adorarán la estatua.'],
      ['Ro 8:28', 2, 'e', 'A los que aman a Dios, todas las cosas les ayudan a bien.'],
      ['2Co 4:16-18', 2, 'e', 'La leve tribulación momentánea produce un eterno peso de gloria; no mirar lo que se ve.'],
      ['Is 43:1-2', 2, 'p', 'Promesa a Israel: cuando pases por las aguas, yo estaré contigo.']
    ]
  },
  {
    id: 'perseverancia',
    name: 'Perseverancia',
    aliases: ['perseverancia', 'perseverar', 'constancia', 'paciencia', 'no rendirse', 'seguir adelante', 'no desmayar'],
    keys: ['cansado', 'cansancio', 'rendirse', 'abandonar', 'resistir', 'carrera', 'animo'],
    related: [['fe-en-pruebas', 'rel'], ['esperanza', 'rel'], ['ser-fiel', 'rel']],
    passages: [
      ['Ga 6:9', 1, 'e', 'No nos cansemos de hacer el bien; a su tiempo segaremos, si no desmayamos.'],
      ['Heb 12:1-3', 1, 'e', 'Corramos con paciencia la carrera, puestos los ojos en Jesús.'],
      ['Stg 1:12', 1, 'p', 'Bienaventurado el que soporta la prueba: recibirá la corona de vida.'],
      ['1Co 15:58', 2, 'e', 'Estad firmes y constantes; vuestro trabajo en el Señor no es en vano.'],
      ['Fil 3:12-14', 2, 'e', 'Pablo: olvidando lo que queda atrás, prosigo a la meta.'],
      ['2Ti 4:7-8', 2, 'r', 'Pablo al final de su vida: he peleado la buena batalla, he acabado la carrera, he guardado la fe.'],
      ['Lc 18:1-8', 2, 'r', 'Parábola de la viuda insistente: orar siempre y no desmayar.']
    ]
  },
  {
    id: 'esperanza',
    name: 'Esperanza',
    aliases: ['esperanza', 'esperar en dios', 'tener esperanza'],
    keys: ['desanimo', 'desesperanza', 'futuro', 'animo', 'abatido', 'sin salida'],
    related: [['promesas', 'rel'], ['consuelo', 'rel'], ['fe-en-pruebas', 'rel'], ['restauracion', 'rel'], ['perseverancia', 'rel']],
    passages: [
      ['Ro 15:13', 1, 'e', 'El Dios de esperanza os llene de todo gozo y paz en el creer.'],
      ['Lm 3:21-26', 1, 'o', 'En medio del dolor: «esto recapacitaré, por lo tanto esperaré»; bueno es esperar en Jehová.'],
      ['Is 40:28-31', 1, 'p', 'Los que esperan a Jehová tendrán nuevas fuerzas; levantarán alas como las águilas.'],
      ['Jer 29:11', 1, 'p', 'Dicho a los desterrados en Babilonia: Dios tiene pensamientos de paz para darles un futuro y una esperanza.'],
      ['Sal 42:5', 2, 'o', '«¿Por qué te abates, oh alma mía? Espera en Dios».'],
      ['1P 1:3-4', 2, 'e', 'Una esperanza viva por la resurrección de Jesucristo.'],
      ['Heb 6:19', 3, 'e', 'La esperanza como ancla del alma, segura y firme.']
    ]
  },
  {
    id: 'provision',
    name: 'La provisión de Dios',
    aliases: ['provision', 'provision de dios', 'proveer', 'dios provee', 'jehova proveera', 'sustento'],
    keys: ['necesidad', 'necesidades', 'escasez', 'falta', 'dinero', 'pan', 'comida', 'trabajo', 'economia', 'deudas'],
    related: [['confianza', 'rel'], ['fidelidad-de-dios', 'rel'], ['gratitud', 'rel']],
    passages: [
      ['Fil 4:19', 1, 'p', 'Mi Dios suplirá todo lo que os falta conforme a sus riquezas en gloria.'],
      ['Mt 6:31-33', 1, 'e', 'Buscad primeramente el reino de Dios, y todas estas cosas os serán añadidas.'],
      ['Sal 23:1-3', 1, 'o', 'Jehová es mi pastor; nada me faltará.'],
      ['Gn 22:13-14', 1, 'r', 'Abraham encuentra un carnero y llama a aquel lugar «Jehová proveerá».'],
      ['1R 17:8-16', 1, 'r', 'La viuda de Sarepta comparte su comida con Elías; la harina y el aceite no se acaban.'],
      ['Ex 16:11-18', 2, 'r', 'Dios da el maná en el desierto: cada uno recogió lo que necesitaba.'],
      ['Jn 6:5-13', 2, 'r', 'Jesús alimenta a una multitud con cinco panes y dos peces.'],
      ['Sal 37:25', 2, 'o', 'No he visto justo desamparado, ni su descendencia que mendigue pan.'],
      ['2Co 9:8', 3, 'p', 'Dios puede hacer que abunde en vosotros toda gracia, teniendo siempre lo suficiente.']
    ]
  },
  {
    id: 'espiritu-santo',
    name: 'El Espíritu Santo',
    aliases: ['espiritu santo', 'el espiritu santo', 'espiritu de dios', 'consolador', 'pentecostes', 'llenura del espiritu', 'dones del espiritu', 'fruto del espiritu'],
    keys: ['espiritu', 'dones', 'poder', 'uncion'],
    related: [['avivamiento', 'rel'], ['bautismo', 'rel'], ['oracion', 'rel'], ['santidad', 'rel'], ['conversion', 'rel']],
    passages: [
      ['Hch 2:1-4', 1, 'r', 'Pentecostés: todos son llenos del Espíritu Santo y hablan en otras lenguas.'],
      ['Jn 14:16-17', 1, 'p', 'Jesús promete otro Consolador, el Espíritu de verdad, que estará con ellos para siempre.'],
      ['Jn 14:26', 1, 'p', 'El Espíritu Santo os enseñará todas las cosas y os recordará lo que Jesús dijo.'],
      ['Hch 1:8', 1, 'p', 'Recibiréis poder cuando venga sobre vosotros el Espíritu Santo, y me seréis testigos.'],
      ['Ga 5:22-23', 1, 'e', 'El fruto del Espíritu: amor, gozo, paz, paciencia, benignidad, bondad, fe, mansedumbre, templanza.'],
      ['Jn 16:7-14', 2, 'e', 'El Espíritu convencerá al mundo de pecado y guiará a toda la verdad.'],
      ['Ro 8:26-27', 2, 'e', 'El Espíritu nos ayuda en nuestra debilidad e intercede por nosotros.'],
      ['1Co 12:4-11', 2, 'e', 'Diversidad de dones, pero el mismo Espíritu.'],
      ['Jl 2:28-29', 2, 'p', '«Derramaré mi Espíritu sobre toda carne»; Pedro cita esta promesa en Pentecostés (Hechos 2:16-18).'],
      ['Ez 36:26-27', 3, 'p', 'Promesa a Israel: pondré dentro de vosotros mi Espíritu.']
    ]
  },
  {
    id: 'bautismo',
    name: 'Bautismo',
    aliases: ['bautismo', 'bautizar', 'bautizarse', 'bautizado', 'bautizados'],
    keys: ['agua', 'sumergir'],
    related: [['arrepentimiento', 'rel'], ['salvacion', 'rel'], ['espiritu-santo', 'rel'], ['conversion', 'rel']],
    passages: [
      ['Mt 28:18-20', 1, 'e', 'Jesús manda hacer discípulos y bautizarlos en el nombre del Padre, del Hijo y del Espíritu Santo.'],
      ['Hch 2:37-41', 1, 'r', 'Pedro: «Arrepentíos, y bautícese cada uno»; se bautizan unas tres mil personas.'],
      ['Ro 6:3-4', 1, 'e', 'Sepultados con Cristo por el bautismo, para andar en vida nueva.'],
      ['Mt 3:13-17', 1, 'r', 'Jesús es bautizado por Juan; el Espíritu desciende y se oye la voz del Padre.'],
      ['Hch 8:35-38', 2, 'r', 'Felipe anuncia a Jesús al etíope, y este pide ser bautizado.'],
      ['Ga 3:27', 2, 'e', 'Los que han sido bautizados en Cristo, de Cristo están revestidos.'],
      ['Col 2:12', 3, 'e', 'Sepultados con él en el bautismo y resucitados con él mediante la fe.']
    ]
  },
  {
    id: 'salvacion',
    name: 'Salvación',
    aliases: ['salvacion', 'ser salvo', 'salvo', 'vida eterna', 'redencion', 'salvador'],
    keys: ['cielo', 'condenacion', 'eternidad', 'perdido'],
    related: [['gracia', 'rel'], ['fe', 'rel'], ['arrepentimiento', 'rel'], ['conversion', 'rel'], ['amor', 'rel']],
    passages: [
      ['Jn 3:16-17', 1, 'e', 'Dios amó tanto al mundo que dio a su Hijo, para que todo el que en él cree tenga vida eterna.'],
      ['Ro 10:9-10', 1, 'e', 'Si confiesas con tu boca que Jesús es el Señor y crees en tu corazón, serás salvo.'],
      ['Ef 2:8-9', 1, 'e', 'Por gracia sois salvos por medio de la fe, no por obras.'],
      ['Hch 4:12', 1, 'e', 'En ningún otro hay salvación.'],
      ['Ro 6:23', 1, 'e', 'La paga del pecado es muerte, mas la dádiva de Dios es vida eterna.'],
      ['Tit 3:4-7', 2, 'e', 'Dios nos salvó no por obras de justicia, sino por su misericordia.'],
      ['Lc 23:39-43', 2, 'r', 'A uno de los crucificados que le pide que se acuerde de él, Jesús responde: «hoy estarás conmigo en el paraíso».'],
      ['Hch 16:29-34', 2, 'r', 'El carcelero de Filipos pregunta qué debe hacer para ser salvo: «Cree en el Señor Jesucristo».']
    ]
  },
  {
    id: 'gracia',
    name: 'Gracia',
    aliases: ['gracia', 'gracia de dios', 'favor de dios', 'favor inmerecido'],
    keys: ['regalo', 'inmerecido', 'don'],
    related: [['salvacion', 'rel'], ['misericordia', 'rel'], ['perdon', 'rel'], ['amor', 'rel']],
    passages: [
      ['Ef 2:4-9', 1, 'e', 'Dios, rico en misericordia, nos dio vida con Cristo: por gracia sois salvos.'],
      ['Ro 3:23-24', 1, 'e', 'Todos pecaron, y son justificados gratuitamente por su gracia.'],
      ['Tit 2:11-12', 1, 'e', 'La gracia de Dios se ha manifestado para salvación y nos enseña a vivir piadosamente.'],
      ['2Co 12:9', 1, 'p', '«Bástate mi gracia; porque mi poder se perfecciona en la debilidad».'],
      ['Ro 5:20', 2, 'e', 'Donde el pecado abundó, sobreabundó la gracia.'],
      ['Jn 1:14-17', 2, 'e', 'El Verbo, lleno de gracia y de verdad; la gracia y la verdad vinieron por Jesucristo.'],
      ['Heb 4:16', 2, 'e', 'Acerquémonos confiadamente al trono de la gracia para hallar ayuda.']
    ]
  },
  {
    id: 'misericordia',
    name: 'Misericordia',
    aliases: ['misericordia', 'misericordioso', 'compasion', 'piedad', 'bondad de dios'],
    keys: ['compadecerse', 'clemencia', 'lastima'],
    related: [['perdon', 'rel'], ['gracia', 'rel'], ['amor', 'rel']],
    passages: [
      ['Lm 3:22-23', 1, 'o', 'Por la misericordia de Jehová no hemos sido consumidos; sus misericordias son nuevas cada mañana.'],
      ['Sal 103:8-13', 1, 'o', 'Misericordioso y clemente es Jehová; como el padre se compadece de sus hijos.'],
      ['Ef 2:4-5', 1, 'e', 'Dios, que es rico en misericordia, nos dio vida juntamente con Cristo.'],
      ['Lc 6:36', 1, 'e', 'Sed misericordiosos, como también vuestro Padre es misericordioso.'],
      ['Lc 10:30-37', 2, 'r', 'Parábola del buen samaritano: el prójimo es «el que usó de misericordia».'],
      ['Mt 5:7', 2, 'p', 'Bienaventurados los misericordiosos, porque ellos alcanzarán misericordia.'],
      ['Mi 7:18', 2, 'e', 'Dios no retiene para siempre su enojo, porque se deleita en la misericordia.'],
      ['Mt 9:35-36', 2, 'r', 'Jesús tiene compasión de las multitudes, como ovejas sin pastor.']
    ]
  },
  {
    id: 'amor',
    name: 'Amor',
    aliases: ['amor', 'amor de dios', 'amar', 'amar al projimo', 'amarnos', 'dios es amor'],
    keys: ['amados', 'querer', 'prójimo', 'projimo'],
    related: [['gracia', 'rel'], ['misericordia', 'rel'], ['perdonar-a-otros', 'rel'], ['reconciliacion', 'rel'], ['salvacion', 'rel']],
    passages: [
      ['1Jn 4:7-11', 1, 'e', 'Dios es amor; en esto consiste el amor: en que él nos amó y envió a su Hijo.'],
      ['Jn 3:16', 1, 'e', 'De tal manera amó Dios al mundo, que dio a su Hijo unigénito.'],
      ['Ro 5:8', 1, 'e', 'Dios muestra su amor en que, siendo aún pecadores, Cristo murió por nosotros.'],
      ['1Co 13:4-8', 1, 'e', 'El amor es sufrido, es benigno… todo lo soporta; el amor nunca deja de ser.'],
      ['Mt 22:36-40', 1, 'e', 'El gran mandamiento: amar a Dios con todo el corazón y al prójimo como a uno mismo.'],
      ['Jn 13:34-35', 1, 'e', 'Un mandamiento nuevo: que os améis unos a otros como yo os he amado.'],
      ['Ro 8:38-39', 2, 'e', 'Nada podrá separarnos del amor de Dios.'],
      ['Jn 15:13', 2, 'e', 'Nadie tiene mayor amor que este, que uno ponga su vida por sus amigos.']
    ]
  },
  {
    id: 'obediencia',
    name: 'Obediencia',
    aliases: ['obediencia', 'obedecer', 'hacer la voluntad de dios', 'guardar sus mandamientos', 'cumplir la palabra'],
    keys: ['mandamientos', 'voluntad de dios', 'hacedores'],
    related: [['temor-de-dios', 'rel'], ['santidad', 'rel'], ['ser-fiel', 'rel'], ['amor', 'rel']],
    passages: [
      ['1S 15:22', 1, 'e', 'Samuel a Saúl: el obedecer es mejor que los sacrificios.'],
      ['Jn 14:15', 1, 'e', 'Jesús: «Si me amáis, guardad mis mandamientos».'],
      ['Stg 1:22-25', 1, 'e', 'Sed hacedores de la palabra, y no tan solamente oidores.'],
      ['Mt 7:24-27', 1, 'r', 'Parábola de las dos casas: el que oye las palabras de Jesús y las hace edifica sobre la roca.'],
      ['Gn 12:1-4', 2, 'r', 'Dios llama a Abram a dejar su tierra, y Abram se va como Jehová le dijo.'],
      ['Jos 1:7-8', 2, 'e', 'Cuidar de hacer conforme a toda la ley y meditar en ella de día y de noche.'],
      ['Fil 2:8', 2, 'e', 'Cristo se humilló haciéndose obediente hasta la muerte, y muerte de cruz.']
    ]
  },
  {
    id: 'humildad',
    name: 'Humildad',
    aliases: ['humildad', 'humilde', 'humillarse', 'mansedumbre'],
    keys: ['orgullo', 'soberbia', 'arrogancia', 'vanidad', 'servir'],
    related: [['arrepentimiento', 'rel'], ['obediencia', 'rel'], ['servicio', 'rel'], ['confesion', 'rel']],
    passages: [
      ['Stg 4:6-10', 1, 'e', 'Dios resiste a los soberbios y da gracia a los humildes; humillaos delante del Señor.'],
      ['1P 5:5-6', 1, 'e', 'Revestíos de humildad; humillaos bajo la poderosa mano de Dios.'],
      ['Fil 2:3-8', 1, 'e', 'Estimar a los demás como superiores; Cristo se despojó y se humilló.'],
      ['Mi 6:8', 1, 'e', 'Lo que Dios pide: hacer justicia, amar misericordia y humillarte ante tu Dios.'],
      ['Lc 18:9-14', 1, 'r', 'El fariseo y el publicano: el que se humilla será enaltecido.'],
      ['Pr 16:18-19', 2, 'e', 'Antes del quebrantamiento es la soberbia.'],
      ['Jn 13:3-15', 2, 'r', 'Jesús lava los pies de sus discípulos y les dice que hagan lo mismo.'],
      ['Mt 18:1-4', 2, 'e', 'El que se humilla como un niño, ese es el mayor en el reino de los cielos.']
    ]
  },
  {
    id: 'servicio',
    name: 'Servir a los demás',
    aliases: ['servicio', 'servir', 'servir a otros', 'servir a dios', 'ayudar al projimo'],
    keys: ['ayudar', 'siervo', 'ministerio', 'voluntario'],
    related: [['humildad', 'rel'], ['amor', 'rel']],
    passages: [
      ['Mr 10:42-45', 1, 'e', 'El Hijo del Hombre no vino para ser servido, sino para servir; el que quiera ser grande, sea servidor.'],
      ['Jn 13:12-15', 1, 'r', 'Después de lavarles los pies, Jesús dice: «ejemplo os he dado».'],
      ['Ga 5:13', 1, 'e', 'Servíos por amor los unos a los otros.'],
      ['1P 4:10', 1, 'e', 'Cada uno ministre a los otros según el don que ha recibido.'],
      ['Mt 25:34-40', 2, 'e', 'Lo que hicisteis a uno de estos más pequeños, a mí lo hicisteis.'],
      ['Col 3:23-24', 2, 'e', 'Hacedlo de corazón, como para el Señor.']
    ]
  },
  {
    id: 'oracion',
    name: 'Oración',
    aliases: ['oracion', 'orar', 'rezar', 'clamar', 'intercesion', 'interceder', 'pedir a dios'],
    keys: ['pedir', 'peticion', 'hablar con dios', 'padre nuestro'],
    related: [['fe', 'rel'], ['confianza', 'rel'], ['espiritu-santo', 'rel'], ['avivamiento', 'rel'], ['perseverancia', 'rel']],
    passages: [
      ['Mt 6:5-13', 1, 'e', 'Jesús enseña a orar en lo secreto y da el Padre nuestro.'],
      ['Lc 11:9-13', 1, 'e', 'Pedid, y se os dará; buscad, y hallaréis; llamad, y se os abrirá.'],
      ['Fil 4:6-7', 1, 'e', 'Presentad vuestras peticiones a Dios en toda oración y ruego, con acción de gracias.'],
      ['1Ts 5:16-18', 1, 'e', 'Orad sin cesar; dad gracias en todo.'],
      ['Stg 5:13-16', 1, 'e', 'La oración eficaz del justo puede mucho.'],
      ['Jer 33:3', 2, 'p', '«Clama a mí, y yo te responderé».'],
      ['Mt 26:36-44', 2, 'r', 'Jesús ora en Getsemaní: «no sea como yo quiero, sino como tú».'],
      ['1Jn 5:14-15', 2, 'e', 'Si pedimos conforme a su voluntad, él nos oye.']
    ]
  },
  {
    id: 'temor-de-dios',
    name: 'El temor de Dios',
    aliases: ['temor de dios', 'temor de jehova', 'temor del senor', 'temer a dios', 'reverencia'],
    keys: ['respeto a dios', 'sabiduria'],
    related: [['obediencia', 'rel'], ['santidad', 'rel'], ['humildad', 'rel']],
    passages: [
      ['Pr 1:7', 1, 'e', 'El principio de la sabiduría es el temor de Jehová.'],
      ['Pr 9:10', 1, 'e', 'El temor de Jehová es el principio de la sabiduría.'],
      ['Ec 12:13', 1, 'e', 'Teme a Dios y guarda sus mandamientos, porque esto es el todo del hombre.'],
      ['Sal 111:10', 1, 'o', 'El principio de la sabiduría es el temor de Jehová.'],
      ['Sal 34:7-9', 2, 'o', 'El ángel de Jehová acampa alrededor de los que le temen; nada falta a los que le temen.'],
      ['Sal 103:17', 2, 'o', 'La misericordia de Jehová es eterna sobre los que le temen.'],
      ['Hch 9:31', 2, 'r', 'Las iglesias crecían andando en el temor del Señor y fortalecidas por el Espíritu Santo.'],
      ['Fil 2:12', 3, 'e', 'Ocupaos en vuestra salvación con temor y temblor.']
    ]
  },
  {
    id: 'santidad',
    name: 'Santidad',
    aliases: ['santidad', 'santificacion', 'ser santos', 'vida santa', 'pureza'],
    keys: ['puro', 'limpio', 'apartarse del pecado', 'tentacion', 'mundo'],
    related: [['obediencia', 'rel'], ['temor-de-dios', 'rel'], ['espiritu-santo', 'rel']],
    passages: [
      ['1P 1:14-16', 1, 'e', 'Sed santos en toda vuestra manera de vivir, porque Dios es santo.'],
      ['Heb 12:14', 1, 'e', 'Seguid la paz con todos y la santidad, sin la cual nadie verá al Señor.'],
      ['Ro 12:1-2', 1, 'e', 'Presentad vuestros cuerpos como sacrificio vivo, santo; no os conforméis a este siglo.'],
      ['1Ts 4:3-7', 1, 'e', 'La voluntad de Dios es vuestra santificación: Dios no nos llamó a inmundicia.'],
      ['Sal 119:9-11', 2, 'o', '¿Con qué limpiará el joven su camino? Con guardar tu palabra.'],
      ['Is 6:1-8', 2, 'r', 'Isaías ve al Señor («Santo, santo, santo»), reconoce su impureza y su culpa es quitada.'],
      ['2Co 7:1', 2, 'e', 'Limpiémonos de toda contaminación, perfeccionando la santidad en el temor de Dios.']
    ]
  },
  {
    id: 'avivamiento',
    name: 'Avivamiento',
    aliases: ['avivamiento', 'avivar', 'aviva tu obra', 'renovacion espiritual', 'despertar espiritual'],
    keys: ['fuego', 'reavivar', 'iglesia fria', 'despertar', 'mover de dios'],
    related: [['espiritu-santo', 'rel'], ['oracion', 'rel'], ['arrepentimiento', 'rel'], ['humildad', 'rel']],
    passages: [
      ['Hab 3:2', 1, 'o', 'Oración de Habacuc: «Oh Jehová, aviva tu obra en medio de los tiempos».'],
      ['Sal 85:6', 1, 'o', '«¿No volverás a darnos vida, para que tu pueblo se regocije en ti?».'],
      ['Hch 2:41-47', 1, 'r', 'Tras Pentecostés: la iglesia persevera en la doctrina, la comunión y la oración, y crece cada día.'],
      ['2Cr 7:14', 2, 'p', 'Promesa dada a Israel: si el pueblo se humilla, ora y busca a Dios, él oirá y sanará su tierra.'],
      ['Hch 4:31', 2, 'r', 'Después de orar, el lugar tiembla y todos son llenos del Espíritu Santo.'],
      ['Is 57:15', 2, 'p', 'Dios habita con el quebrantado y humilde para hacer vivir su espíritu.'],
      ['Ez 37:1-14', 3, 'a', 'Visión de los huesos secos que reciben vida, dirigida a Israel; aquí solo como relación temática.'],
      ['Neh 8:1-12', 3, 'r', 'Al leerse públicamente la ley, el pueblo llora y luego se alegra: «el gozo de Jehová es vuestra fuerza».']
    ]
  },
  {
    id: 'sanidad',
    name: 'Sanidad',
    aliases: ['sanidad', 'sanar', 'sanacion', 'curacion', 'dios sana'],
    keys: ['enfermedad', 'enfermo', 'enferma', 'salud', 'hospital', 'dolencia'],
    related: [['fe', 'rel'], ['oracion', 'rel'], ['restauracion', 'rel'], ['consuelo', 'rel']],
    passages: [
      ['Stg 5:14-15', 1, 'e', '¿Está alguno enfermo? Llame a los ancianos para que oren por él; la oración de fe salvará al enfermo.'],
      ['Sal 103:1-5', 1, 'o', 'Bendice, alma mía, a Jehová: él es quien sana todas tus dolencias.'],
      ['Ex 15:26', 1, 'p', 'Dios se presenta a Israel: «yo soy Jehová tu sanador».'],
      ['Mr 5:25-34', 1, 'r', 'La mujer enferma desde hacía doce años es sanada al tocar el manto de Jesús.'],
      ['Jer 17:14', 2, 'o', 'Sáname, oh Jehová, y seré sano.'],
      ['Is 53:4-5', 2, 'p', 'Profecía del siervo sufriente: «por su llaga fuimos nosotros curados»; Mateo 8:17 la cita al relatar sanidades.'],
      ['Mr 10:46-52', 2, 'r', 'El ciego Bartimeo clama a Jesús y recobra la vista.'],
      ['Jn 5:1-9', 2, 'r', 'Jesús sana a un hombre enfermo desde hacía treinta y ocho años junto al estanque de Betesda.'],
      ['Sal 147:3', 3, 'o', 'Él sana a los quebrantados de corazón (sanidad interior).']
    ]
  },
  {
    id: 'liberacion',
    name: 'Liberación',
    aliases: ['liberacion', 'libertad', 'ser libre', 'liberar', 'libertar'],
    keys: ['cadenas', 'esclavitud', 'ataduras', 'atadura', 'vicio', 'adiccion', 'opresion', 'carcel'],
    related: [['salvacion', 'rel'], ['restauracion', 'rel'], ['proteccion', 'rel']],
    passages: [
      ['Jn 8:31-36', 1, 'e', 'La verdad os hará libres; si el Hijo os liberta, seréis verdaderamente libres.'],
      ['Lc 4:16-21', 1, 'e', 'En Nazaret Jesús lee Isaías: pregonar libertad a los cautivos y poner en libertad a los oprimidos.'],
      ['Ga 5:1', 1, 'e', 'Estad firmes en la libertad con que Cristo nos hizo libres.'],
      ['Sal 34:4-7', 1, 'o', 'Busqué a Jehová, y él me oyó, y me libró de todos mis temores.'],
      ['Ex 14:13-22', 2, 'r', 'Israel sale de Egipto: Dios abre el mar Rojo.'],
      ['Hch 16:25-26', 2, 'r', 'Pablo y Silas cantan en la cárcel; un terremoto abre las puertas y se sueltan las cadenas.'],
      ['Hch 12:5-11', 2, 'r', 'Mientras la iglesia ora, un ángel saca a Pedro de la cárcel.'],
      ['Mr 5:1-20', 2, 'r', 'Jesús libera al endemoniado gadareno, que después cuenta lo que Dios hizo con él.'],
      ['Ro 6:17-18', 3, 'e', 'Libertados del pecado, vinisteis a ser siervos de la justicia.']
    ]
  },
  {
    id: 'reconciliacion',
    name: 'Reconciliación',
    aliases: ['reconciliacion', 'reconciliar', 'reconciliarse', 'hacer las paces', 'paz con dios'],
    keys: ['enemistad', 'conflicto', 'pelea', 'discusion', 'relacion rota', 'familia dividida', 'separados'],
    related: [['perdon', 'rel'], ['perdonar-a-otros', 'rel'], ['amor', 'rel'], ['paz', 'rel'], ['volver-a-dios', 'rel']],
    passages: [
      ['2Co 5:17-21', 1, 'e', 'Dios nos reconcilió consigo mismo por Cristo y nos dio el ministerio de la reconciliación.'],
      ['Ro 5:10-11', 1, 'e', 'Siendo enemigos, fuimos reconciliados con Dios por la muerte de su Hijo.'],
      ['Mt 5:23-24', 1, 'e', 'Antes de presentar la ofrenda, reconcíliate primero con tu hermano.'],
      ['Lc 15:11-32', 1, 'r', 'El padre recibe y abraza al hijo que vuelve.'],
      ['Gn 33:1-11', 2, 'r', 'Esaú corre al encuentro de Jacob, lo abraza y ambos lloran.'],
      ['Ef 2:13-16', 2, 'e', 'Cristo derribó la pared de separación y reconcilió a ambos pueblos con Dios.'],
      ['Col 1:19-22', 2, 'e', 'Por medio de Cristo Dios reconcilia consigo todas las cosas.'],
      ['Ro 12:18', 2, 'e', 'Si es posible, en cuanto dependa de vosotros, estad en paz con todos.']
    ]
  },
  {
    id: 'paz',
    name: 'Paz en medio de la ansiedad',
    aliases: ['paz', 'paz de dios', 'ansiedad', 'tranquilidad', 'calma', 'descanso'],
    keys: ['preocupacion', 'estres', 'nervios', 'insomnio', 'agobio', 'cansado', 'tormenta'],
    related: [['confianza', 'rel'], ['consuelo', 'rel'], ['miedo', 'rel']],
    passages: [
      ['Jn 14:27', 1, 'p', 'La paz os dejo, mi paz os doy; no se turbe vuestro corazón.'],
      ['Fil 4:6-7', 1, 'p', 'La paz de Dios, que sobrepasa todo entendimiento, guardará vuestros corazones.'],
      ['Is 26:3', 1, 'p', 'Tú guardarás en completa paz a aquel cuyo pensamiento en ti persevera.'],
      ['Mt 11:28-30', 1, 'p', 'Venid a mí todos los que estáis trabajados y cargados, y yo os haré descansar.'],
      ['Sal 4:8', 2, 'o', 'En paz me acostaré, y asimismo dormiré.'],
      ['Jn 16:33', 2, 'p', 'En el mundo tendréis aflicción; pero confiad, yo he vencido al mundo.'],
      ['Mr 4:35-41', 2, 'r', 'Jesús calma la tempestad: «Calla, enmudece».'],
      ['Ro 5:1', 3, 'e', 'Justificados por la fe, tenemos paz para con Dios.']
    ]
  },
  {
    id: 'miedo',
    name: 'Miedo y valentía',
    aliases: ['miedo', 'no temas', 'valentia', 'valor', 'esfuerzate', 'cobardia'],
    keys: ['temor', 'tener miedo', 'asustado', 'panico', 'gigantes', 'enfrentar'],
    related: [['presencia-de-dios', 'rel'], ['proteccion', 'rel'], ['confianza', 'rel'], ['paz', 'rel']],
    passages: [
      ['Jos 1:9', 1, 'p', 'Esfuérzate y sé valiente; no temas, porque Jehová tu Dios estará contigo.'],
      ['Is 41:10', 1, 'p', '«No temas, porque yo estoy contigo».'],
      ['2Ti 1:7', 1, 'e', 'No nos ha dado Dios espíritu de cobardía, sino de poder, de amor y de dominio propio.'],
      ['Sal 27:1', 1, 'o', 'Jehová es mi luz y mi salvación; ¿de quién temeré?'],
      ['Sal 56:3-4', 2, 'o', 'En el día que temo, yo en ti confío.'],
      ['1Jn 4:18', 2, 'e', 'El perfecto amor echa fuera el temor.'],
      ['1S 17:45-47', 2, 'r', 'David a Goliat: «yo vengo a ti en el nombre de Jehová».'],
      ['Mt 14:25-31', 2, 'r', 'Jesús camina sobre el mar: «¡Tened ánimo; yo soy, no temáis!».']
    ]
  },
  {
    id: 'gratitud',
    name: 'Gratitud y alabanza',
    aliases: ['gratitud', 'agradecimiento', 'dar gracias', 'accion de gracias', 'alabanza', 'alabar', 'adoracion', 'adorar'],
    keys: ['gracias', 'agradecer', 'cantar', 'celebrar', 'bendecir'],
    related: [['provision', 'rel'], ['fidelidad-de-dios', 'rel']],
    passages: [
      ['1Ts 5:18', 1, 'e', 'Dad gracias en todo, porque esta es la voluntad de Dios.'],
      ['Sal 100:1-5', 1, 'o', 'Entrad por sus puertas con acción de gracias, por sus atrios con alabanza.'],
      ['Sal 103:1-5', 1, 'o', 'Bendice, alma mía, a Jehová, y no olvides ninguno de sus beneficios.'],
      ['Lc 17:11-19', 1, 'r', 'De diez leprosos sanados, solo uno vuelve a dar gracias a Jesús.'],
      ['Col 3:15-17', 1, 'e', 'Sed agradecidos; cantad con gracia en vuestros corazones al Señor.'],
      ['Sal 150:1-6', 1, 'o', 'Todo lo que respira alabe a Jehová.'],
      ['Jn 4:23-24', 2, 'e', 'Los verdaderos adoradores adorarán al Padre en espíritu y en verdad.'],
      ['Heb 13:15', 2, 'e', 'Ofrezcamos siempre a Dios sacrificio de alabanza.'],
      ['Sal 34:1-3', 2, 'o', 'Bendeciré a Jehová en todo tiempo; su alabanza estará de continuo en mi boca.']
    ]
  },
  {
    id: 'promesas',
    name: 'Las promesas de Dios',
    aliases: ['promesas de dios', 'promesas', 'promesa', 'dios cumple sus promesas'],
    keys: ['cumplir', 'palabra de dios'],
    related: [['fidelidad-de-dios', 'rel'], ['esperanza', 'rel']],
    passages: [
      ['2Co 1:20', 1, 'e', 'Todas las promesas de Dios son en Cristo «sí» y «amén».'],
      ['Nm 23:19', 1, 'e', 'Dios no es hombre para que mienta: lo que dijo, ¿no lo hará?'],
      ['Jos 21:45', 1, 'r', 'No faltó palabra de todas las buenas promesas que Jehová había hecho; todo se cumplió.'],
      ['2P 3:9', 2, 'e', 'El Señor no retarda su promesa, sino que es paciente.'],
      ['Is 55:10-11', 2, 'p', 'La palabra de Dios no volverá a él vacía.'],
      ['Heb 10:23', 2, 'e', 'Fiel es el que prometió.']
    ]
  },
  {
    id: 'ser-fiel',
    name: 'Ser fieles a Dios',
    aliases: ['ser fiel', 'ser fieles', 'fidelidad a dios', 'lealtad', 'fieles'],
    keys: ['fiel', 'compromiso', 'constancia'],
    related: [['fidelidad-de-dios', 'rel'], ['obediencia', 'rel'], ['perseverancia', 'rel']],
    passages: [
      ['Mt 25:19-23', 1, 'r', 'Parábola de los talentos: «Bien, buen siervo y fiel; sobre poco has sido fiel».'],
      ['Lc 16:10', 1, 'e', 'El que es fiel en lo muy poco, también en lo más es fiel.'],
      ['1Co 4:2', 1, 'e', 'Se requiere de los administradores que cada uno sea hallado fiel.'],
      ['Ap 2:10', 1, 'p', 'Sé fiel hasta la muerte, y yo te daré la corona de la vida.'],
      ['Rt 1:16-17', 2, 'r', 'Rut no abandona a Noemí: «tu pueblo será mi pueblo, y tu Dios mi Dios».'],
      ['Dn 6:10', 2, 'r', 'Aunque se ha prohibido, Daniel sigue orando tres veces al día como antes.'],
      ['Pr 3:3-4', 3, 'e', 'Nunca se aparten de ti la misericordia y la verdad.']
    ]
  }
]

export const BASE_PACK: InsightPack = { id: 'base', revision: 1, title: 'Temas bíblicos básicos', topics }
export const INSIGHT_PACKS: InsightPack[] = [BASE_PACK]
