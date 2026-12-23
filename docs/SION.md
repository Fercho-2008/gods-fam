# GOD'S FAM — SION (asistente de voz local)

Rama `jarvis`. Spec completa del usuario en la conversación del 22-12-2026. Nombre provisional: debe poder cambiarse
sin tocar la arquitectura (un único sitio con el nombre y la palabra de activación).

## Registro de avance (se actualiza en cada paso)
- ✅ 22-12-2026 · Paso 1: inspección (resultados abajo).
- ✅ 22-12-2026 · Paso 2: decisiones del usuario:
  - activación por la frase **«Oye SION»** (más el botón);
  - tres asistentes con nombre propio, cada uno con su voz y su frase de activación «Oye <nombre>»:
    **SION** = voz Pablo (por defecto) · **SHALOM** = voz Helena · **EDÉN** = voz Laura. La interfaz nunca dice
    Pablo/Laura/Helena. Si falta la voz en el PC, se usa Helena. Hay que comprobar que el modelo reconoce
    «shalom» y «edén» (palabras raras en español);
  - el modelo de voz va **dentro del instalador y de la actualización** (nadie instala nada aparte);
  - SION llega a todos como actualización **0.4.0 solo cuando esté terminado y probado**, desactivado por defecto.
  - **solo un asistente activo a la vez** (se elige en Configuración; por defecto SION);
  - animación: estilo **interfaz holográfica tipo HUD** (inspiración Iron Man, diseño propio, sin copiar nada de Marvel),
    **rojo protagonista**, resto de colores libres, **llamativa y más grande** que los 100–130 px de la spec (≈200 px).
  - ajustes de la animación (22-12-2026): sombra/halo oscuro detrás de la esfera y del texto «Escuchando…» para que se
    lean sobre cualquier fondo; el nombre bajo la esfera es el del asistente activo; colores por asistente:
    **SION rojo + dorado**, **SHALOM blanco**, **EDÉN verde + dorado**; aspecto de **remolino de partículas luminosas**
    (referencia visual del usuario, diseño propio) en canvas 2D, solo mientras está activa.
  - v3 de la esfera (petición: «que se vean mejor»): partículas más grandes con estela (trazos cortos en la dirección
    del giro) y doble pasada de brillo, núcleo con rayos, 280 px. Ubicación: flotando sobre la ventana principal,
    **abajo en el centro encima de la barra de estado**, fondo transparente (solo el halo oscuro suave); posición
    configurable. Nunca en la ventana de proyección.
  - ✅ el usuario aprueba la esfera v3 y la posición. En Ajustes: **tamaño ajustable** (deslizador 160–400 px,
    280 por defecto) y **posición** (abajo centro · abajo derecha · abajo izquierda · centro · arriba derecha).
- 🟡 22-12-2026 · Paso 3: laboratorio de reconocimiento (frases sintetizadas con las 3 voces de Windows, vosk-browser
  en Electron, modelo small-es-0.42):
  - órdenes en texto libre: «pon génesis uno uno», «proyecta», «siguiente diapositiva», «salmo veintitrés»,
    «busca la canción santo por siempre» → reconocidas palabra por palabra con las 3 voces;
  - activación: con gramática mínima «oye X» salta con cualquier «oye s…»; con palabras señuelo no salta nunca en
    frases trampa, pero «oye sion» quedaba demasiado estricto. Regla: **«oye» obligatorio delante**; se aceptan
    variantes de acento y parecidas (síon/sión, shálom/shalóm/shalon/salom, éden/eden/edem) por petición del usuario.
  - resultado con variantes (75 grabaciones sintéticas): EDÉN 100 % en edén/éden/eden/edem; SHALOM 100 % en
    shalom/shálom/shalóm/salom; SION 100 % en «sión» (la forma natural); la voz sintética lee «sion» sin tilde como
    «salón» y «síon» como «sí on». Frases trampa (oye canción, oye son, oye visión, oye hermano, el salón de la
    iglesia, el jardín del edén, shalom a todos, sion es la ciudad de Dios…): **ninguna activa**. Cruces entre nombres
    (decir «oye shalom» con SION activo) despiertan al asistente activo: aceptado, solo hay uno a la vez.
  - variantes finales: sion = sión, sion, sí on, si on, zion · shalom = shalom, salón, jalón · edén = edén, eden.
    El modelo no conoce salom/shalon/chalón/éden/edem como palabras, pero las reconoce por sonido como las de arriba.
  - pendiente: prueba con la voz real del usuario y su micrófono.
- Decisiones del 22-12-2026 (cont.): los asistentes **responden según lo que hacen y pueden preguntar**. Tras una
  pregunta («Lo tengo. ¿Quiere que lo proyecte?») el micrófono **se reabre unos segundos sin decir «oye…»** para la
  respuesta (sí / proyecta / no / otra orden). Siempre tratan al usuario **de usted**.
- Decisión del 22-12-2026: los ajustes del asistente **no van en Configuración**, sino en **un icono propio** de la
  barra de herramientas con el **logotipo de la marca** (se puede adaptar un poco, p. ej. con ondas de voz).
- ▶ Paso 4: motor de voz dentro de GOD'S FAM.
  - ✅ ajustes `sion.*` (desactivado por defecto), `src/shared/sion/assistants.ts` (nombres, voces, variantes,
    colores, gramática del detector), `scripts/sion-modelo.mjs` (descarga única con huella SHA-256 →
    `resources/sion/modelo-es.tar.gz`, fuera de git), `gfmedia://sion/modelo-es.tar.gz`, CSP con
    `'wasm-unsafe-eval'` y `worker-src blob:`, `src/main/sion/tts.ts` (voz WinRT en un PowerShell aparte),
    canales `sion:voices/speak/stop`.
  - ✅ `src/renderer/sion/engine.ts` (micrófono elegido → detector → orden; sin grabar nada).
  - ✅ `speaker.ts` (solo por la salida elegida; si no está, no suena), `src/shared/sion/interpret.ts` (reglas, números
    hablados, libros, traducciones; 12 pruebas en `tests/unit/sion.test.ts`), `executor.ts` (usa setPreview /
    selectPreview / goLive / showNow / toggleMode / vídeo; preguntas «¿Quiere que lo proyecte?», elegir entre varias
    canciones, «ahora el 29» con contexto de 3 min, respuestas pendientes 25 s).
  - Petición del usuario: **entender frases ambiguas** («pasa a blanco», «cambia a negro», «ponme el negro», «vete a
    negro ya»). Si la frase solo habla de la pantalla se hace; si es larga o dudosa, **pregunta** («¿Quiere la pantalla
    en negro?») y solo actúa con «sí»; si mezcla ideas («negro o blanco») dice que no ha entendido.
  - ⏳ esfera, icono propio con el logo, panel de ajustes y controlador de estados.
- (antiguo) Paso 3: diseño de la esfera (preguntar al usuario) y motor de voz.

## Inspección (PC de desarrollo, Windows 10)
- Voces locales en español de España: OneCore **Pablo**, **Laura**, **Helena**; SAPI Helena Desktop. Sin Internet.
- Dispositivos: Micrófono Realtek, Altavoces Realtek, VB-Audio Virtual Cable (CABLE Input/Output, posible ruta de OBS).
  No hay cascos conectados ahora mismo.
- Reconocimiento candidato: **Vosk** con `vosk-browser` 0.0.8 (Apache-2.0, WASM en un Worker, sin llamadas de red,
  sin eval; 5,8 MB) + modelo `vosk-model-small-es-0.42` (Apache-2.0, 38 MB comprimido; SHA-256 del ZIP
  09B239888F633EF2F0B4E09736E3D9936ACFD810BC65D53FAD45261762C6511F). Admite gramática limitada en tiempo de ejecución.
- Descartados: Porcupine (necesita clave de acceso comercial), Whisper.cpp (modelo ≥75 MB y 1–2 s por orden en CPU de 2015,
  binario nativo), servicios en la nube (prohibidos por la spec).

## Arquitectura propuesta
| Parte | Dónde | Cómo |
|---|---|---|
| Captura | renderer principal | `getUserMedia` con el `deviceId` elegido; nunca el predeterminado si se eligió otro |
| Palabra de activación | Worker (WASM) | Vosk con gramática mínima `["sion", "[unk]"]`: barato, no transcribe nada más |
| Orden | mismo Worker | Vosk con gramática de órdenes + libros + títulos de canciones, ventana de 5 s |
| Interpretación | `src/shared/sion/` | reglas propias, puras y con pruebas (preparar ≠ proyectar) |
| Ejecución | renderer | las funciones que ya existen (loaders, projection, servicio) |
| Voz | proceso aparte | WinRT SpeechSynthesis → WAV → `audio.setSinkId(cascos)`; si faltan los cascos, no suena |
| Interfaz | ventana principal | esfera SVG/CSS 100–130 px abajo en el centro; nunca en la proyección |

### 22-12-2026 · Probado en la app real
- El motor de voz vive en una **ventana oculta aparte** (src/main/sion/engineHost.ts, src/renderer/sion-engine.html, preload propio src/preload/sion.ts):
  si se cae, GOD'S FAM y la proyección siguen. Solo esa ventana permite 'unsafe-eval' (la librería Vosk lo exige); no tiene acceso a datos ni canales.
  La ventana principal vuelve a la política estricta (script-src 'self').
- El modelo se descarga en la página del motor y se pasa al Worker como blob: (el Worker no podía leer gfmedia:).
- Resultado (tests/lab/sion-ui.mjs, datos de prueba aparte): arranca en ~3 s; en espera ~3 % de CPU; Esc oculta la esfera; al apagar se cierra la ventana y se libera el micrófono.
- Icono del asistente = corazón con corona de espinas del usuario (src/renderer/assets/sion-heart-128.png, fondo transparente y borde blanco).
- Panel: secciones sin recuadros, deslizadores en rojo, tarjetas de asistente con su esfera de color. Botón «Escuchando» en rojo con ancho fijo.
- ⏳ Falta: prueba con la voz real del usuario y cascos; pruebas e2e; modelo en CI; documentación final.
### 22-12-2026 · Esperar la orden, pedir que repita, colocar la esfera y aura
- Tras «Oye …» espera **12 s** a que empiece la orden; mientras se habla, cada palabra da 3,5 s más (no se corta a media frase).
- Lo que llega suelto tras «Oye SION» y una pausa (solo el nombre, un ruido, 1–2 palabras sin sentido) se ignora y sigue escuchando.
  Probado con audio sintético: «Oye Sión» · 2,5 s de silencio · «pon Génesis uno uno» → oye la orden completa.
- Si no oye nada o no entiende: «No le he oído / Perdone, no le he entendido. ¿Me lo repite?» y vuelve a escuchar sin «oye».
  La segunda vez seguida: «Sigo sin entenderle. Llámeme cuando quiera.» y vuelve a la espera.
- Posición «Donde yo la coloque»: botón «Colocar arrastrando» en el apartado Esfera (único sitio donde se puede mover).
  Se guarda en % de la ventana (ajustes sion.posX / sion.posY). Esc o «Cancelar» no cambian nada.
- Aura de activación (SionAura.tsx): al despertar, la ventana se tiñe ~1,9 s con los colores del asistente y una línea de luz
  recorre el borde; mientras escucha queda un borde suave fijo. Solo CSS; no aparece al reabrir tras una pregunta.
### 22-12-2026 · Más preciso, más rápido, contenido por nombre, entrada suave
Opinión del usuario tras probarlo con su voz: no entendía bien, había que esperar a que terminara de hablar para repetir, y quería cámaras/fuentes/vídeos/imágenes por su nombre.
- **Reconocimiento doble** durante la orden (engine.ts): uno libre y otro guiado por el vocabulario de GOD'S FAM
  (commandVocabulary en interpret.ts: órdenes, números, libros y nombres reales de canciones, vídeos, imágenes, cámaras y fuentes;
  se renueva cada 90 s). El guiado solo gana si es fiable (confianza ≥ 0,62, se entiende como orden) **y coincide** con el libre
  (textAgreement ≥ 0,5): sin eso forzaba palabras de órdenes sobre frases cualquiera (visto en prueba: «déjalo la play adelante»).
  Palabras con acento comprobadas contra el diccionario del modelo (~100 000 palabras sacadas de Gr.fst).
- **Contenido por nombre**: intención nueva 'named' (sustituye a song/media) con pista canción/vídeo/imagen/cámara.
  El ejecutor busca en todo con parecido tolerante (letras mal oídas, «cámara uno» = «Cámara 1»); si hay varias parecidas pregunta cuál.
  «… en pantalla / en directo / al aire» al final = orden expresa de proyectar. «proyecta lo» se une a «proyéctalo».
- **Más rápido**: «¿Perdone?» (corto) y escucha al instante; frases habituales sintetizadas al encender (caché de 60);
  respuestas más cortas («Génesis 1:1, preparado. ¿Lo proyecto?»); pausa entre órdenes 350 ms.
- **Más formas de decir**: quita eso, apaga la pantalla, avanza, la próxima, retrocede, reanuda, congela el vídeo, enséñame…
- **Entrada y salida de la esfera** con animación propia (crece con un pequeño rebote; sale encogiéndose).
- Pruebas: 17 unitarias; en la app con voz sintética: «pon santo por siempre» → preparada sin tocar el directo;
  frase sin sentido → «¿Perdone?» y, a la segunda, «Sigo sin entenderle.»; «Oye Sión» + pausa + orden → la oye entera.
- ⏳ Sin probar con una cámara/fuente real por nombre (misma lógica que canciones). Siguiente: rediseño de la esfera estilo JARVIS.
## Órdenes nuevas y orden de un tirón (22-12-2026)
- ✅ «Oye Sión pasa a blanco» dicho rápido y de un tirón: se activa en cuanto «oye + nombre» aparece en lo parcial (sensibilidad ≤3) y la confianza se mide solo sobre «oye + nombre». Probado con voz sintética rápida: «Pantalla en blanco».
- ✅ Diapositiva concreta: «proyecta la segunda diapositiva», «ve a la diapositiva cinco», «la última estrofa en pantalla» (kind `slide`).
- ✅ Cambiar de asistente: «quiero cambiar a SHALOM», «pásame con EDÉN»: el nuevo saluda con su voz y queda escuchando.
- ✅ Cambiar de traducción: «cambia a la NVI», «pon la Reina Valera»; si hay un pasaje preparado se vuelve a preparar en la nueva.
- ✅ Canción nueva: «crea una canción nueva llamada …» abre el editor con el título puesto (probado por voz). La letra se escribe a mano.
- Si al principio queda un trozo del nombre («ción crea…»), se prueba la orden sin esa palabra.
- 23 pruebas unitarias de SION, 180 en total ✅.

## SION desde el móvil (GOD'S FAM SUNDAY) — 22-12-2026
- ✅ Sunday va cifrado (https) con un **certificado propio** creado en el ordenador sin Internet (`src/main/remote/cert.ts`: ECDSA P-256,
  X.509 escrito a mano en DER, 10 años, guardado en `%APPDATA%\GodsFam\remote\`). Cookie con `Secure`. Si falla el certificado, sigue en http.
- ✅ Botón **«Hablar con SION»** en el móvil (`modules/sunday/PhoneMic.tsx`): mantener pulsado y hablar (máx. 14 s), sin «Oye…».
  El móvil solo graba; lo pasa a 16 kHz/16 bits y lo envía a `POST /api/voice` (sesión con PIN, permiso «proyectar», máx. 15 s).
- ✅ El ordenador lo reconoce con el mismo motor (`SionEngineHost.phone` → `engine.phone`: ambos reconocedores + 1 s de silencio).
  Solo con el asistente encendido en el ordenador (si no, el móvil dice «Active SION en el ordenador»).
- ✅ El móvil ve al asistente: `SundayState.assistant` (nombre, color, lo que dice) en una burbuja encima del botón.
- Aviso honesto: la primera vez cada móvil muestra «la conexión no es privada» (Configuración avanzada → Continuar). Chrome puede
  volver a preguntarlo pasados unos días. Lo explica la ventana de Sunday.
- Pruebas: `tests/lab/sion-movil.mjs` (11 comprobaciones ✔: https, PIN, audio aceptado, canción en Preparado en ~2 s, el móvil recibe la
  respuesta, sin PIN 401, audio largo rechazado). e2e 39/39 ✔ (adaptada a https). 🔌 Falta probarlo con un móvil de verdad.
- ✅ **Manos libres desde el móvil** (22-12-2026, petición del usuario): interruptor «Manos libres» junto al botón. El móvil envía el micrófono
  en trozos de 250 ms a `POST /api/voice-stream` (≤1 s por trozo, uno detrás de otro) y el motor los usa como micrófono con «Oye …»
  (`engine.phoneStream`); mientras llegan, el micrófono del ordenador se ignora. Solo un móvil a la vez (409 al segundo). La pantalla
  del móvil no se apaga (Wake Lock); al salir de la página se para y lo avisa. Lab: «Oye SION, pasa a negro» → pantalla en negro ✔.
- ✅ Orden de un tirón con pausita tras el nombre: el motor ignora el nombre mal oído («oyes cien») como frase suelta y sigue
  escuchando la orden (`stripWakeLoose`, `isScrap` en engine.ts). Antes se perdía la orden mientras procesaba ese trozo.
- ✅ **Esfera 3D nueva** (22-12-2026, elegida por el usuario: mezcla de «Reactor» y «Holograma»): `src/renderer/sion/orb3d.ts`.
  Dentro esfera de 460 puntos, alrededor icosfera (42 vértices, 120 aristas) con barrido de luz, fuera dos órbitas con su luz.
  Proyección en perspectiva a mano en Canvas 2D, 30 fps, solo mientras se ve: 1,8 ms por fotograma medido.
  Se mueve con el VOLUMEN de quien habla: micrófono (usted) o la voz del asistente (`speakingLevel()` en speaker.ts calcula el
  volumen del propio WAV cada 30 ms). Con la voz: la malla saca picos, la esfera interior se hincha, el núcleo crece, las órbitas
  aceleran y cada golpe de voz lanza una onda. Sube al momento y baja despacio (no tiembla). Movimiento reducido respetado.

## Fluidez y versión 0.4.0 (22-12-2026)
- ✅ Esfera a 60 fps dibujada a su tamaño real en pantalla (antes lienzo de 600 px encogido); si un fotograma cuesta más de 7 ms
  baja sola a 30 fps. Suavizado del volumen por tiempo (igual a 30 que a 60 fps). La esfera queda creada y dormida (opacidad 0)
  y al encender el asistente se hace un «ensayo invisible» (warmOrb + animaciones al 1 %) para que la primera aparición no dé tirones.
- ✅ Aura: la luz del borde ya no es un degradado cónico que gira (repintaba toda la ventana): cuatro estelas que solo se
  desplazan (transform) con Web Animations; las piezas están siempre creadas y transparentes.
- Medido con `tests/lab/sion-fluidez.mjs`: reposo 61 fps, esfera escuchando 60 fps sin tirones, activaciones 2.ª y siguientes
  60 fps sin tirones; la primera de la sesión 53 fps con 2 fotogramas largos (antes 43 fps y 4).
- Modelo de voz en el instalador: los workflows de GitHub ejecutan `node scripts/sion-modelo.mjs` antes de compilar
  (comprueba SHA256) y `abrir-gods-fam.ps1` lo descarga si falta.
- 0.4.0: `jarvis` unida a `main`; SION sigue apagado por defecto (`sion.enabled` false).

## 23-12-2026 · Móvil, fuentes y barra
- ✅ **Pulsar y hablar en directo desde el móvil**: antes el móvil grababa y enviaba al soltar, y mientras tanto el ordenador
  escuchaba con SU micrófono. Ahora PhoneMic manda trozos de 250 ms a `/api/voice-stream?ptt=start|more|end`
  (servidor: `VoiceMode`), el motor (`phoneTalk`) se pone a escuchar SOLO al móvil (`phoneOwned`: el micrófono del ordenador
  no cuenta ni mueve la esfera) y al soltar añade 1 s de silencio. Al pulsar en el móvil, el móvil manda (descarta una escucha
  que hubiera empezado el ordenador). Las preguntas siguientes («¿Lo proyecto?», «¿Perdone?») también se contestan desde el
  móvil: `resume()` ya no suelta `phoneOwned`; lo sueltan un «Oye …» al ordenador, su botón «Hablar» (`listen` con `pc`) y Esc.
  Probado (`tests/lab/sion-movil.mjs`, `GF_PC_MIC` = el ordenador oyendo otra frase con «Oye Sion»): respuesta en 3 s.
- ✅ **Fuentes por voz**: «prepara/proyecta la cámara/fuente/capturadora/obs + nombre». Parecido de nombres sacado a
  `src/shared/sion/names.ts` (puro, con pruebas `tests/unit/sion-names.test.ts`): por cómo suena (`soundKey`: «chico ni» =
  «Chicony»), siglas deletreadas («u ese be» = USB, «o be ese» = OBS), números con palabras. Si pide una cámara/fuente y no
  entiende el nombre, ofrece las que hay («la primera…, ¿Cuál?»); con una sola, la usa. Probado en la app real con voz sintética
  (`tests/lab/sion-fuentes.mjs`). OJO: el modelo de voz no conoce palabras que no son españolas (las ignora el guiado): con
  nombres en español («Cámara del púlpito») se entiende mejor.
- ✅ Barra: los textos ya no se montan; de 1200 px arriba caben todos (en 1366 los nombres largos en dos líneas); por debajo de
  1100 solo iconos (antes esa regla no valía con el diseño Mac). `tests/lab/barra.mjs`.
- ✅ **Más liviano** (23-12-2026, petición del usuario: «muy fluido pero sin consumir mucha RAM, que se note al desactivar SION»).
  Medido con `tests/lab/memoria.mjs` (memoria por proceso con `app.getAppMetrics`):
  · el controlador de SION escuchaba `devicechange` siempre; eso arranca los servicios de vídeo y audio de Chromium (~160 MB de
    memoria de trabajo) aunque el asistente esté apagado. Ahora solo con SION encendido. Arranque: 557 → 397 MB (de trabajo).
  · al apagar SION se vacía también la caché de frases habladas (`clearVoiceCache`).
  · diálogos (Configuración, Sunday, CHECK, plantillas, papelera, buscar, SION), editores (canción, fuente, temporizador) e
    INSIGHT con `React.lazy`: se cargan la primera vez que se abren. Paquete principal 696 → 412 KB.
  · SION encendido ≈ +400 MB (motor de voz 260 MB); al apagarlo se libera casi todo (quedan ~120 MB que Chromium no
    devuelve hasta reiniciar). Probado: `audio-service-quit-timeout-ms` no cierra el servicio de audio en Electron 45 (descartado).
- ✅ **Modo ligero** (23-12-2026, el usuario lo pidió): ajuste `ui.light` (Ajustes → General, `#set-light`) → `<html data-light>`.
  CSS al final de looks.css: sin transiciones, sombras, desenfoques ni sombras de texto en la ventana; las animaciones duran
  0,001 ms (siguen lanzando `animationend`). NO toca `.sv` (lo proyectado y sus vistas previas). Miniaturas de vídeo = icono
  (sin un `<video>` por miniatura). Con la proyección abierta, el monitor En directo va sin `motion` (no decodifica el vídeo
  ni abre la cámara por segunda vez). Prueba: `tests/lab/ligero.mjs`.
