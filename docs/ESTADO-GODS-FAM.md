# GOD'S FAM — ESTADO COMPLETO DEL PROGRAMA (23-12-2026)

> Resumen de **todo el programa GOD'S FAM**: qué es, cómo está hecho, todo lo que hace hoy (versión 0.5.0 publicada), lo que se ha
> hecho para la próxima versión 0.6.0 «SION inteligente», lo que falta, los problemas conocidos y las decisiones del usuario.
> Pensado para pegarlo entero a otro asistente (ChatGPT, Claude…) y que entienda el proyecto sin ver el código. Todo lo que pone
> está comprobado en el código o en pruebas salvo donde dice «pendiente», «no probado» o «decidido, sin programar».

**Resumen en una frase**: GOD'S FAM es un programa de escritorio para Windows, hecho a medida para la Iglesia Maranatha, que
 proyecta canciones, versículos, vídeos, imágenes, cámaras, presentaciones, avisos, relojes y temporizadores en las pantallas del
 culto, sin Internet, con control remoto desde el móvil, comprobación antes del culto, búsqueda temática bíblica, actualizador
 propio firmado y un asistente de voz (SION, SHALOM y EDÉN) que en la 0.6.0 gana inteligencia local.

## 0. Cómo se trabaja en este proyecto (normas del usuario)

**GOD'S FAM** es el programa de proyección y realización audiovisual de la **Iglesia Maranatha**
(eslogan: *One family. One purpose. One worship.*). El usuario no es programador: escribe en español, quiere que trabajes
solo, por pasos verificables, y que le digas las cosas claras y sin jerga.

**Normas que no se rompen (del usuario):**

- Responder y escribir toda la interfaz y la documentación **en español**. Tratar al usuario con cercanía; SION lo trata de «usted» y «señor».
- **Probar antes de decir que algo funciona.** Distinguir siempre: ✅ probado · 🟡 parcial · ⏳ pendiente · 🔌 requiere hardware ·
  ❔ no probado. En el informe final de SION: Implementado / Integrado / Probado / Validado / Parcial / Pendiente / No viable.
- **Guardar paso a paso**: commit + push después de cada paso que funcione («para que si se acaban los créditos no se pierda»).
  Sin pull requests. Los commits terminan con `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Nunca el correo del usuario.
- **En cada mensaje**, terminar diciendo **qué se programaría a continuación** y si conviene **seguir o parar** (por créditos).
- **No tocar nunca la copia del escritorio** `C:\Users\82sev\Desktop\APP\gods-fam` (rama `main`): el usuario la actualiza él mismo
  con su acceso directo `GOD'S FAM.lnk` → `scripts/abrir-gods-fam.ps1`. No abrir ese acceso directo. Todo el trabajo va en la
  **copia de trabajo `C:\Users\82sev\Desktop\APP\gods-fam-jarvis`, rama `jarvis`**.
- **Todo lo de SION inteligente va SOLO a `jarvis`**; `main` no recibe nada hasta que el usuario lo valide y se publique la 0.6.0.
- Repositorio **PÚBLICO** (https://github.com/Fercho-2008/gods-fam): nunca subir Biblias `.ewb`/`.gfb`, datos personales,
  copias de seguridad, ZIPs, instaladores, modelos, voces, `.pem` ni claves. La clave privada de actualizaciones vive fuera del
  repo (`C:\Users\82sev\Desktop\APP\claves-gods-fam`). El usuario publica él mismo los borradores de Releases.
- **Offline real**: nada esencial depende de Internet. `%APPDATA%\GodsFam` (datos del usuario) es intocable; las pruebas usan `GODSFAM_DATA_DIR`.
- La app **nunca menciona «EasyWorship»** en textos visibles. No copiar código, recursos ni marca de EasyWorship.
- **No instalar paquetes ni skills de terceros sin revisar procedencia y contenido.** Descargas solo de fuentes oficiales, con
  huella SHA-256 comprobada.
- **Voces que imiten a personas reales o marcas: prohibidas** (Nate Gentile, Cortana, JARVIS…).
- Parar solo los procesos que hayas arrancado tú.

**Entorno del PC del usuario (Windows 10, PowerShell 5.1):**

- Node: `C:\Users\82sev\tools\node-v22.23.5-win-x64` · Git portátil: `C:\Users\82sev\tools\mingit\cmd` (anteponer al PATH).
- Comandos: `npm run typecheck`, `npx vitest run` (unitarias), `npm run build`, laboratorio `node tests/lab/conversacion.mjs <carpeta-capturas>`
  (lanza Electron real con datos temporales; `GF_ESFERA=1` saca capturas de la esfera de los tres asistentes).
- **Trampas de PowerShell ya sufridas**:
  - `[IO.File]` con rutas **relativas** escribe en la copia del ESCRITORIO (la carpeta inicial de la consola). Usar siempre rutas absolutas.
  - PowerShell **no distingue mayúsculas en variables**: `$J` y `$j` son la misma (una vez se pisó la ruta y las pruebas corrieron en la copia del escritorio).
  - En cadenas con comillas dobles, `` `${…} `` de las plantillas de TypeScript se estropea; en here-strings dobles `\\s` queda doble. Revisar tras escribir.
  - `Get-Content -Raw` + `Set-Content` estropea los acentos: usar `[IO.File]` con UTF-8 sin BOM.
  - Los comandos que contienen el texto `'../'` los bloquea la herramienta: usar la herramienta Edit para esas líneas.

**Hardware:**

- **PC de pruebas y visto bueno (el del usuario)**: i7-6700K, 16 GB, GeForce **940M** (modesta). Todo debe funcionar y poder aprobarse aquí.
- **PC de la iglesia**: i5-9600K, 16 GB, **RTX 2060** (memoria de vídeo exacta por confirmar con `nvidia-smi`). Allí conviven
  GOD'S FAM + **OBS** (codifica con NVENC, emite a YouTube/Facebook) + **Google Chrome** + Photoshop. La emisión y la proyección van siempre primero.
- Cámaras: Canon EOS 250D, XA40, XA60 (vía capturadora HDMI→USB o EOS Webcam Utility).

---

## 1. Qué es GOD'S FAM (todo lo que hace hoy, versión 0.5.0 en `main`)

Programa de escritorio **Windows 10/11 x64**, alternativa propia a EasyWorship, **100 % sin Internet**. Interfaz en español,
tema gris carbón (`#1f2228` / paneles `#272b32`), fuente Arial; lo proyectado usa Tahoma por defecto. Logo oficial: corona de
espinas + corazón blanco sobre rojo `#B30D0C`, siempre con borde blanco redondeado.

**Técnica:** Electron 45 · React 19 · TypeScript · electron-vite · SQLite con `node:sqlite` (sin módulos nativos; FTS5 sin acentos;
migraciones en `src/database/migrations.ts`, esquema v14, nunca editar una publicada) · IPC con lista cerrada `src/shared/channels.ts`
+ esquemas zod `src/shared/ipc.ts` + manejadores `src/main/ipc/register.ts`, respuesta `{ok,data}|{ok,error}`; el renderer usa `api()`.
Datos en `%APPDATA%\GodsFam\`. Bloqueo de red desde ventanas (`src/main/security.ts`).

### Pantalla principal (estructura tipo EasyWorship)
- Menús (Archivo, Editar, Ver, Insertar, Herramientas, Configuración, Ayuda), barra de herramientas con iconos grandes
  (Ajustes, Nuevo servicio, Nueva canción, Copia, Buscar, Check, Sunday, SION, Hablar/Escuchando, Ensayo, **Enviar a directo**,
  Alertas, Reloj, Fondo, Logo, Negro, Blanco, Limpiar, Proyectar), panel **Servicio** (izquierda), **Preparado** y **En directo**
  (centro/derecha, lista de diapositivas con color por sección + salida pequeña), **Biblioteca** abajo con pestañas
  Canciones · Biblia · Medios · Fondos · Presentaciones · Alertas, barra de estado (base de datos, guardado, pantallas, CPU/temperatura/GPU).
- Todo redimensionable (react-resizable-panels v4). Tres diseños: clásico, moderno y **Mac (por defecto)**. Modo ligero (`ui.light`).
- Pantalla de inicio, ventana mínima 640×400, icono propio (corazón con corona de espinas).

### Proyección
- Segunda ventana a pantalla completa sin bordes en la pantalla elegida (con una sola pantalla, Esc la cierra). Vista previa con la forma real del proyector.
- Modos Negro / Blanco / Logo / Limpiar, logo propio, **botón de Emergencia** (mensaje de emergencia, F9/Mayús+F9, reinicio de la proyección si se cuelga).
- **Transiciones** de fundido (ajuste de duración, 500 ms por defecto), letra que se ajusta sola al máximo tamaño posible (`fitFontSize`),
  estilos de texto (contorno / limpio / franja / sombra), posición del texto (arriba/centro/abajo), mayúsculas, color.
- **Ensayo**: preparar sin tocar lo proyectado. **Deshacer/rehacer** de la lista del servicio (Ctrl+Z/Y). Atajos: flechas, Espacio, AvPág/RePág, Intro, B, W, L, C, F5.

### Canciones
- Crear, editar, buscar (título, autor, letra, etiquetas; sin acentos), favoritas, notas privadas, papelera (60 días).
- **Editor** con división en diapositivas por estrofas/coros (una línea «Coro» cuenta como etiqueta), **mayúsculas automáticas**
  configurables, **orden al proyectar** (estrofas/repeticiones), fondo por canción y por diapositiva (se conserva al editar la letra),
  plantillas de texto, importar/exportar canciones `.txt` y servicios `.gfservicio`.
- **GOD'S FAM MOTION** (0.5.0): animaciones tipográficas por fragmento en las canciones (migración v14 `songs.motion`; docs/MOTION.md).

### Biblia
- 8 Biblias del usuario (DHH, LBLA, NTV, NVI, NVIS, PDT, RVR60, TLA) convertidas a formato propio cifrado `.gfb` (nunca en el repo).
- Pestañas de traducciones (ordenables), cuadro de cita «LIBRO CAPÍTULO:VERSÍCULO» con autocompletado (Espacio/→ avanzan, Intro proyecta),
  búsqueda por palabras, libros/capítulos/versículos, Mayús+clic para rangos, recientes y favoritos, ocultar Biblias, cita + traducción en pantalla.
- **GOD'S FAM INSIGHT**: búsqueda temática bíblica local sin IA (38 temas, 301 pasajes revisados, relaciones), panel lateral con botón dorado.

### Medios, fondos, cámaras y más
- Biblioteca de **Medios** (vídeos con audio, volumen, pausa, bucle/una vez) y **Fondos** separada (vídeos de fondo siempre sin sonido),
  miniatura elegida, ajuste contain/fill/cover (por defecto llenar sin deformar), protocolo `gfmedia://` con trozos (Range).
- **Fuentes en directo** (cámaras/capturadoras, OBS Virtual Camera, NVIDIA Broadcast), transición a cámara sin negro.
- **Presentaciones** PowerPoint (por COM) y PDF (WinRT) convertidas a imágenes.
- **Alertas** (que pasan o fijas), **Reloj** de esquina, **Temporizadores** (cuentas atrás con fondo).
- **Diapositiva de texto**, **plantillas**, **buscar en todo** (Ctrl+Espacio), perfiles de pantalla (`displayProfiles`).
- Arrastrar desde cualquier biblioteca al servicio en la posición deseada. Servicio con el nombre del día al arrancar.

### Módulos con nombre propio
- **GOD'S FAM CHECK**: comprobación antes del culto (letras, ortografía con vocabulario de las Biblias, vídeos, cámaras, CPU, GPU,
  temperatura, fotogramas perdidos) + vigilancia continua (`src/main/monitor.ts`) y avisos laterales.
- **GOD'S FAM SUNDAY**: control remoto desde el navegador del móvil por la red local (QR, PIN de 6 cifras, sesiones, permisos, sin app ni Internet).
- **GOD'S FAM UPDATE**: actualizador propio firmado con Ed25519, canales, historial, vuelta atrás; el usuario publica las versiones.
- **Copias de seguridad** automáticas y verificadas (las previas a migración no se borran nunca).

### SION clásico (en `main` desde la 0.4.0, apagado por defecto)
- Asistente de voz con tres identidades: **SION** (hombre, rojo y dorado), **SHALOM** (mujer, blanco y azul), **EDÉN** (mujer, verde y dorado).
  Palabra de activación «Oye SION / SHALOM / EDÉN» o botón «Hablar».
- Oído: **Vosk** (WebAssembly, modelo español pequeño) en una **ventana oculta propia** sin freno en segundo plano (`src/main/sion/engineHost.ts`,
  `backgroundThrottling:false`): oye y responde aunque GOD'S FAM no esté delante. Voz: voces de Windows.
- Esfera animada 3D (lienzo), teñido de la pantalla y línea que recorre el borde al activarse; posición y tamaño configurables.
- Entiende órdenes con reglas (`src/shared/sion/interpret.ts`) y las ejecuta (`src/renderer/sion/executor.ts`): proyectar/preparar
  canciones y pasajes, siguiente/anterior, negro/blanco/logo/limpiar, traducción, cambiar de asistente, etc.
- Pulsar-y-hablar desde el móvil (Sunday). Ajustes en su propio icono con el logo (no en Configuración).
- **Problema conocido del clásico (motivo de la 0.6.0)**: entiende mal muchas frases (p. ej. «proyecta…»), porque Vosk pequeño se equivoca mucho.

---

## 2. Lo HECHO en `jarvis` para la 0.6.0 (23-12-2026) — probado salvo donde se indica

Punto de recuperación: etiqueta `punto-antes-sion-ia`. Último commit al cerrar: ver `git log` de `jarvis` (≥ `ae73d4a`).
**211→217 pruebas unitarias en verde**, `typecheck` limpio, laboratorio con el cerebro real **14/14** en el PC de la 940M.

1. **Cerebro local (modo avanzado)** ✅
   - `llama-server` de llama.cpp **b13661** (MIT) como **proceso aparte** en 127.0.0.1 (puerto libre), prioridad baja, `-t`/`-tb`
     según núcleos, contexto 4096, `--jinja`, Qwen3 sin «modo pensar», temperatura 0,25.
   - Modelos (catálogo con SHA-256 en `src/shared/sion/brain.ts`): **Qwen3-1.7B Q8_0** (~1,8 GB, «Ligero», tarjetas modestas) y
     **Qwen3-4B** (~2,5 GB, «Completo», RTX). Perfil elegido solo según la tarjeta (detecta con `nvidia-smi`).
   - Descarga verificada (solo https y hosts permitidos en cada redirección, tamaño exacto, SHA-256, `.part` + renombrar).
   - Se cierra solo a los **5 minutos** sin uso y al apagar SION/el modo avanzado/la app: **0 MB** apagado (comprobado: no queda proceso).
   - `src/main/sion/brain.ts` (clase `SionBrain`), canales `sion:brain`, `sion:brainDownload`, `sion:brainChat`, `sion:brainStop`, ajuste `sion.advanced`.
   - Medido en la 940M: carga 1,6 s; primera respuesta ~3-5 s tras precalentar la ficha (`warmBrain` al despertar/abrir el chat); siguientes 2-6 s; ~2,3 GB de RAM.
2. **Conversación** ✅ (`src/renderer/sion/converse.ts`, `src/shared/sion/persona.ts`)
   - Fichas de personalidad compactas (sección 20 del documento maestro), siempre «usted» y «señor», respuestas cortas.
   - Contexto por asistente (14 mensajes, se olvida a los 10 min). Chat de texto en la ventana de SION (misma conversación que la voz).
   - Herramientas que pide el cerebro: `orden(frase)` (una frase del modo clásico → `interpret()` → ejecutor real), `buscar(texto,tipo)`, `insight(tema)`.
   - **Las órdenes exactas siguen yendo al clásico al instante**; el cerebro solo entra con frases que el clásico no entiende. Si el cerebro falla → modo clásico.
   - Redes de seguridad: herramienta escrita como texto se ejecuta; si nombra un título encontrado y no ejecutó, lo hace de verdad
     (nunca dice que hizo algo que no hizo); respuesta en otro alfabeto se descarta; corrección de tuteo (`fixUsted`) y limpieza (`cleanSay`).
3. **Herramientas nuevas** ✅ (intenciones nuevas de `interpret.ts`, valen también en el clásico): INSIGHT («¿qué versículos van con…?»
   dice 3 en voz y la lista entera escrita; «la segunda» la prepara), servicio (añadir una o varias cosas, «borra eso del servicio» con
   Ctrl+Z, «qué hay en el servicio»), fondos por nombre (canciones/Biblia/ambos), avisos (guardados o nuevos), reloj, temporizadores, abrir CHECK.
4. **Estética** ✅ (capturas revisadas de los tres): color de «pensando» propio — **SION dorado intenso, SHALOM azul celeste, EDÉN turquesa** —
   con mezcla suave; la esfera **late con la voz** (crece hasta un 22 % con el micrófono y con la voz del asistente; solo `transform`, barato);
   teñido un poco más marcado; chat en rojo y dorado. Vale en los dos modos (es la misma esfera). ❔ No probado con micrófono real.
5. **Humor** ✅: ajuste `sion.humor` (sin bromas / sutil por defecto / algo más) en el panel.
6. **Permisos** ✅ (`src/shared/sion/permissions.ts`): lo delicado que el cerebro pide sin que el usuario lo haya dicho con sus palabras se
   pregunta («¿Pongo la pantalla en negro?»); **nunca proyecta sin pedirlo** (lo deja en Preparado).
7. **Memoria duradera** ✅ (`src/main/sion/memory.ts`, `src/renderer/sion/memoryStore.ts`): «recuerda que…», «¿qué recuerdas?», «olvida lo de…»;
   archivo `%APPDATA%\GodsFam\sion\memoria.json` (máx. 60, escritura segura); compartida por los tres; las 12 últimas van en la ficha del cerebro;
   lista con «Olvidar» en el panel; si el cerebro quiere guardar algo no pedido, pregunta. Probado: «¿Cómo se llama el pastor?» → «Andrés».
8. **Arreglo del clásico** ✅ (`src/shared/sion/speech.ts`): SION decía otra cita distinta de la proyectada (proyectaba Juan 16:16 y decía otra cosa)
   porque la voz de Windows lee «16:16» como una **hora**. Ahora dice «Juan 16, versículo 16» / «versículos 1 al 6». ❔ Falta que el usuario lo oiga.
   **OJO: este y todos los arreglos de `jarvis` NO están en la app del usuario ni en el PC de la iglesia hasta publicar la 0.6.0.**

**Mediciones hechas (sin programar todavía):**
- **Whisper** (oídos) en la 940M, frase de 6 s, servidor residente: base 4 hilos 1,04 s · 8 hilos 0,83 s · **+ `-bs 1 -bo 1 -ac 512` → 0,33 s** sin perder calidad;
  small con todo 1,03 s; tiny 0,2 s pero se equivoca (descartado). Memoria: base 179 MB, small 381 MB. Ambos transcriben perfecto
  «Proyecta el salmo 23 y luego pon la canción cuán grande es Él en el servicio de hoy» (Vosk falla en estas).
  Binario oficial **whisper.cpp b5907** `whisper-blas-bin-x64.zip` (20,9 MB, sha256 `98a4691eb23a3a2afe91b0773bea5b2b4bcd5e7432a49e588724e84268711f11`, trae `whisper-server.exe`).
  Modelos de `huggingface.co/ggerganov/whisper.cpp`: `ggml-base-q5_1.bin` 57 MB sha256 `422f1ae452ade6f30a004d7e5c6a43195e4433bc370bf23fac9cc591f01a8898`;
  `ggml-small-q5_1.bin` 181 MB sha256 `ae85e4a935d7a567bd102fe55afc16bb595bdb618e11b2fc7591bc08120411bb`; para la RTX: medium-q5_0 514 MB, large-v3-turbo-q5_0 547 MB.
- **Voces naturales** (Piper) probadas en la 940M: ~1,1 s por frase, 126-160 MB mientras habla. **Elegidas (definitivas)**:
  SION = **Bruno** (Dancenteno, España, Apache-2.0, `es_ES-bruno-ultimo-medium.onnx` ~63 MB, silencio entre frases 0,3 s; necesita **Piper 1.5, GPL** → programa aparte);
  SHALOM = **claude mejorada** (HirCoir, México, `es_MX-claude-14947-epoch-high.onnx` 63 MB, Piper actual);
  EDÉN = **sharvard mujer, tono más agudo** (rhasspy v1.0.0, `es_ES-sharvard-medium` speaker 1, `length_scale 1.0, noise_scale 0.75, noise_w 0.9`, tono ×1,09, CC BY 3.0).
  Total ~200 MB, se descargan aparte (no en el instalador). Créditos en «Acerca de». Muestras fuera del repo en `C:\Users\82sev\Desktop\APP\sion-voces-prueba`.
  **Todavía NO están dentro del programa.**

---

## 2b. Preferencias y decisiones del usuario sobre SION (todas, con detalle)

### Qué debe ser SION
- Un **asistente inteligente de verdad dentro de GOD'S FAM**, no una interfaz que se parezca a JARVIS: que **entienda prácticamente todo**
  lo que se le dice y tenga **acceso a cada apartado** de GOD'S FAM, mediante herramientas controladas (nunca acceso libre al sistema).
- **Imprescindible desde la primera versión**: **conversar con contexto** («que tenga cerebro»), **usar INSIGHT y responder en base a él**
  («¿qué versículos van con el arrepentimiento?» → consulta INSIGHT, dice los 3 principales en voz, muestra la lista entera por escrito
  con la explicación de cada pasaje, y **ofrece acciones**: «¿Preparo alguno?», «¿lo añado al servicio o lo proyecto?»; «el segundo»
  lo prepara). Puede **explicar la Biblia si se le pregunta** («¿qué significa este versículo?»), siempre con el texto de las Biblias instaladas.
- **Regla de oro**: el modelo **nunca escribe versículos de memoria**; todo texto bíblico y toda cita sale de las Biblias instaladas o de
  INSIGHT mediante herramientas. Si no lo encuentra, lo dice.
- **Nunca finge**: no dice que ha hecho algo que no ha hecho; si una herramienta falla, lo dice.
- **Dos modos**: **clásico** (sin IA: reglas, órdenes exactas, instantáneo) y **avanzado** (con cerebro local). Las órdenes exactas
  van siempre por el clásico aunque el avanzado esté encendido; el cerebro solo entra cuando hace falta. Si el cerebro falla, clásico.
- **El clásico también mejora, pero sin IA** («no debe ser IA sino un asistente»): recibe los oídos nuevos (Whisper), las voces
  naturales y la esfera nueva; entiende con reglas ampliadas y responde con frases fijas. Interruptores propios «Oídos mejorados» y «Voz natural».
- Funciona **sin Internet**. Internet y modo híbrido con IA externa: aplazados. Sin suscripciones.

### Los tres asistentes (mismo cerebro, distinta personalidad y voz)
- Un solo modelo cargado; cambiar de asistente solo cambia su ficha de personalidad y su voz. Cada uno lleva su propia conversación;
  comparten la memoria duradera. No hablan entre ellos en esta versión.
- **SION** (hombre): referencia JARVIS (dominante) + Alfred + TARS, sin copiar frases. Inteligente, elegante, sereno, preciso, humor sutil,
  advierte con tacto si el usuario se equivoca. Colores **rojo y dorado** (pensando: **dorado intenso**). Voz: **Bruno** (España).
- **SHALOM** (mujer): paz; referencia Aslan + Elsa. Calma, sabiduría, calidez, firmeza sin ser pasiva ni paternalista. Colores blanco y
  azul (pensando: **azul celeste**). Voz: **claude mejorada** (México), «algo más viva pero tranquila» (la versión calmada «parecía tonta»).
- **EDÉN** (mujer): jardín, libertad; referencia Rapunzel + Campanilla. Alegre, espontánea, cálida, curiosa, sin ser infantil. Colores
  verde y dorado (pensando: **turquesa**). Voz: **sharvard mujer, tono más agudo** (España).
- **Cada uno tiene su voz fija** (no se elige en ajustes). Las voces se descargan aparte (~200 MB, tamaño avisado, huella comprobada).
  Voces de Windows como respaldo. **Prohibido** usar voces que imiten a personas reales o marcas. La voz debe ser **de España** (excepción aceptada: claude, México).

### Cómo habla
- Siempre de **usted** y **«señor»**, nunca tutea (hay corrección automática).
- **Respuestas cortas** por defecto; si se le pide que lo explique, más largas (solo para esa pregunta / la sesión).
- **Saludo solo la primera vez** tras abrir GOD'S FAM; las siguientes veces escucha la orden al momento.
- **Humor**: sutil y ocasional por defecto; ajustable: sin bromas / sutil / algo más.
- Lo que dice aparece **siempre escrito** en la ventana de SION, junto a la esfera; las listas largas, enteras por escrito.
- **Lee la Biblia en voz alta solo si se le pide** («léeme Juan 3:16», «¿cuál es Juan 3:16?»); si solo se pide proyectar o buscar, no la lee.
- Las citas las dice con palabras («Juan 16, versículo 16»), no «16:16» (la voz de Windows lo leía como una hora).

### Activación, escucha y aspecto
- Palabra de activación **igual que siempre**: «Oye SION / SHALOM / EDÉN» (frase completa, nunca «Sion» suelto), también con directo
  (el usuario acepta el riesgo de «Monte Sion» en canciones); si se despierta por error y no oye una orden, se vuelve a dormir sin hacer nada.
- **Micrófono y altavoces propios** elegidos en el menú de SION. Volumen: el mismo siempre, ajustable en sus ajustes.
- Debe **oír y responder aunque el usuario esté en OBS, Chrome o Photoshop** (en los dos modos). En la 0.6.0, **esfera flotante** encima de
  cualquier programa con **línea del borde y teñido**, en la posición configurada en GOD'S FAM, solo mientras SION está activo.
- Estética del SION clásico con los tres asistentes: **rojo y dorado** (no solo naranja); la pantalla se **tiñe** al activarse (como en el
  clásico, un poco más marcado); la esfera **late mucho** cuando habla el usuario y cuando habla el asistente, gastando poco.
- **Rápido con las manos ocupadas**: «Oye SION, proyecta Juan 3:16 / pon de fondo la cruz / pon la cámara 1» en menos de un segundo desde que
  se termina de hablar (en el PC de la iglesia).

### En el culto
- «**Proyecta** …» sale directo a la pantalla; «**prepara / pon** …» lo deja en Preparado (se envía con el botón o diciendo «envíalo»).
- Con OBS transmitiendo, **se adapta solo** (menos procesador y tarjeta; la emisión nunca se resiente). OBS codifica con NVENC en la RTX.
- **Avisos de problemas en pantalla y con voz** (p. ej. temporizador acaba en 10 s, cámara desconectada, vídeo termina en 10 s), con
  **botón «SILENCIAR SION» grande y llamativo** junto al logo de SION (rojo y tachado al silenciar = modo silencio, responde solo por escrito).
- **Una cámara caída en pleno culto: avisa y pregunta**, nunca la recupera solo.
- **Servicio**: añade al servicio abierto en el orden dicho; «borra eso del servicio» lo quita sin preguntar (se deshace con Ctrl+Z).
- **Preparar un culto entero**: pregunta qué canciones, qué fuentes y qué imágenes o vídeos; si se le dice «no», lo deja en paz. No elige
  canciones por su cuenta ni cambia el orden.
- **CHECK**: usa el mismo CHECK de GOD'S FAM y avisa por niveles (críticos, advertencias, recomendaciones); «haz un chequeo» lo ejecuta y lo explica.
- **Recordatorios amables** opcionales (apagados por defecto) con la hora de cada culto por día.
- **OBS**: cambiar escenas y transiciones, grabar/emitir (pregunta antes de parar) y vigilar; se conecta solo.

### Permisos y memoria
- Consultar es libre; **proyectar solo si se pide**; lo delicado (pantalla en negro, quitar del servicio, fondos, avisos, desactivarse,
  borrar, ajustes) se **pregunta** si el usuario no lo dijo con sus palabras.
- **Memoria duradera** local, compartida por los tres: lo que se le pide recordar lo guarda directamente; si él nota algo útil, **pregunta antes**.
  Todo visible, corregible y borrable («qué recuerdas», «olvida lo de…», botón «Olvidar»). Aprender = guardar recuerdos y **soluciones que funcionaron**
  («La última vez se arregló así, ¿lo hago?»), nunca reentrenar el modelo.

### Recursos (petición expresa del usuario)
- **Al apagar SION o su modo avanzado se tiene que notar**: cerebro y oídos son programas aparte que se cierran (0 MB); se descargan solos a los
  **5 minutos** sin uso; prioridad baja; perfil según el ordenador (pequeño en la 940M, mayor en la RTX 2060); se ve en el panel cuánto ocupa.
- Nada de funciones que carguen el PC de forma continua; GOD'S FAM convive con OBS, Chrome y Photoshop.

## 3. Lo que FALTA: plan de la 0.6.0 en orden (todo decidido; solo hay que programarlo y probarlo)

1. **Oídos nuevos (Whisper) en los DOS modos** — ver §4.
2. **Esfera flotante sobre otros programas** (OBS, Chrome, Photoshop): cuando SION escucha/piensa/habla y GOD'S FAM no está delante,
   aparece encima de todo **la esfera + la línea del borde + el teñido**, en **la misma posición configurada en GOD'S FAM**. Ventana
   transparente, siempre encima, que no recoge clics, existe solo mientras SION está activo. Dos modos. Probar con OBS delante.
3. **Voces naturales en los DOS modos** (Bruno / claude mejorada / sharvard), voz fija por asistente, descarga verificada con tamaño
   avisado, voz cargada solo mientras habla, Windows como respaldo. Preparar el texto (frases cortas, números y citas en palabras: `speakable`).
4. **Botón «SILENCIAR SION»** en la barra, junto al logo de SION, **que destaque** (altavoz grande; rojo y tachado al silenciar): corta la voz al
   momento, para avisos hablados, mantiene avisos en pantalla; silenciado = **modo silencio** (responde solo por escrito); se reactiva a mano.
   **Avisos hablados durante el culto**: «el temporizador acaba en 10 segundos», «la cámara se ha desconectado», «el vídeo termina en 10 segundos».
   Volumen de SION: el mismo siempre, ajustable en sus ajustes. Usar solo la salida de audio configurada.
5. **CHECK con SION**: SION usa el mismo CHECK de GOD'S FAM (`runCheck`) y avisa por niveles (críticos / advertencias / recomendaciones).
   «Haz un chequeo» / «comprueba todo» → lo ejecuta y resume en voz + detalle escrito. Añadir a CHECK lo de SION (micrófono, oídos, voces,
   modelos descargados, memoria libre). **Recordatorios amables** opcionales (apagados por defecto); al activarlos, menú con la hora de cada
   culto por día y la antelación («Señor, faltan 5 minutos y la proyección no está abierta»).
   **SION aprende de los arreglos**: si detecta un problema y lo arregla, guarda «problema → lo que funcionó» y la próxima vez lo propone
   («La última vez se arregló así, ¿lo hago?»). Nunca hace nada delicado sin permiso; en pleno culto, una cámara caída solo se avisa y se pregunta.
6. **Preparar un culto entero**: SION pregunta paso a paso qué canciones añadir, qué fuentes (cámaras) y qué imágenes o vídeos. Si el usuario
   dice «no» / «déjalo», lo deja en paz. No elige canciones por su cuenta ni cambia el orden. Al final, resumen real (preparado, pendiente, problemas).
7. **OBS** (sin IA, dos modos): conexión local **obs-websocket** (OBS 28+, 127.0.0.1:4455, contraseña). El usuario activa el servidor en OBS
   **una vez**; GOD'S FAM guarda la contraseña cifrada (safeStorage) y **se conecta solo** al arrancar y cuando se abra OBS (reintento suave, sin avisos
   si está cerrado). Vigilar: directo cortado, fotogramas perdidos, grabación parada, indicador emitiendo/grabando. Voz: empezar/parar grabación y
   emisión (pregunta antes de parar), **cambiar de escena** («cambia a la escena cámara 2», por parecido) y **transiciones** («pon la transición fundido»,
   «con corte», duración). Apartado en Configuración con interruptor, contraseña y «probar conexión».
8. **Órdenes de comodidad** (dos modos): «deshaz eso» (Ctrl+Z) y «rehaz» (Ctrl+Mayús+Z) de lo último que hizo SION; «vuelve atrás» / «la anterior» =
   la pantalla vuelve a lo de antes; **favoritos por voz** («pon el fondo de siempre», «el aviso de la ofrenda»); registro **«lo que hizo SION hoy»**.
9. **Solo modo avanzado**: **canción desde letra pegada** (divide estrofas/coro/puente, quita repeticiones, mayúsculas, **corrige faltas** mostrando
   cada cambio subrayado para aceptar o editar, como el corrector del teclado; nada se guarda sin revisión); **buscar canciones por lo que dicen**
   («la que habla de un río»; índice de las letras creado una vez); **explicar errores de CHECK** en palabras sencillas; **preguntas sobre el programa**
   («¿cómo se pone un fondo?» → lo explica o enseña dónde). Avisar si se usan durante el culto (cargan el procesador).
10. **Interfaz más limpia y manejo** (concretado comparando con EasyWorship 6):
    - Quitar el botón **Blanco** de la barra (el resto de la barra igual).
    - Quitar **Negro/Blanco/Limpiar de al lado de «En directo»** (Emergencia se queda).
    - Textos de ayuda de paneles vacíos: **opcionales, activados por defecto**, interruptor fácil en Ajustes.
    - Un solo título por panel: quitar las etiquetas PREVIA/LIVE; «Preparado»/«En directo» como texto normal, no pastilla.
    - Barra de estado e «Internet: sí»: iconos pequeños que solo destacan si hay problema.
    - **NO tocar** el aspecto de los paneles (redondeado/Mac) ni la biblioteca (Todas/Favoritas).
    - **Doble clic en una canción = preparar; otro doble clic = proyectar** (ya no añade al servicio; añadir: botón, arrastrar, clic derecho). Lo mismo en **Biblia y Medios**.
    - **Intro** sobre lo seleccionado = preparar; Intro otra vez = proyectar. **Búsqueda por letras** en las listas («sub» → «Sublime gracia»).
    - Menú **Configuración → «Actualizaciones…»** debajo de «Atajos de teclado» (abre directamente el apartado de actualizaciones).
11. **Revisión final y publicación**: repasar el registro de `docs/SION-IA.md`, comprobar que **todos los arreglos** van incluidos y probados, pruebas en
    el PC del usuario, comprobar que CHECK/MEDIA/SUNDAY/INSIGHT/UPDATE funcionan con SION apagado o fallando, informe final, unir `jarvis` a `main`
    y publicar **GOD'S FAM 0.6.0 · «SION inteligente»** (el usuario publica el borrador de Releases).

**Además pendiente del plan original de SION**: saludo solo la primera vez tras abrir GOD'S FAM (las siguientes, escucha al momento); proyectar las
elecciones de INSIGHT con Biblias reales; crear canciones por voz; leer versículos en voz alta solo si se pide («léeme Juan 3:16»).

---

## 4. Cómo programar los oídos nuevos (Whisper) — diseño acordado

**Decisión del usuario**: el modo clásico también recibe los oídos nuevos, las voces y la esfera, **pero sin cerebro**: «no debe ser IA sino un
asistente». Whisper solo convierte voz en texto; quien decide sigue siendo `interpret.ts`. Por eso Whisper va en un interruptor propio
**«Oídos mejorados»** en el panel de SION, independiente del modo avanzado.

- **Vosk se queda SOLO para la palabra de activación** («Oye SION…», siempre encendido, barato). Tras despertar, se graba la frase
  (el audio ya pasa por la ventana oculta del motor) hasta el silencio y se envía como WAV/PCM 16 kHz mono al proceso principal.
- **Proceso principal → `whisper-server.exe`** en 127.0.0.1 con puerto libre, mismo patrón que `SionBrain`: carpeta `%APPDATA%\GodsFam\sion\ears`,
  descarga verificada (binario b5907 + modelo, tamaños avisados), prioridad baja, se cierra a los 5 min sin uso, 0 MB apagado, se cierra con la app.
  Petición `POST /inference` (multipart `file`, `language=es`, `response_format=text`).
- **Ajustes medidos**: modelo **base q5_1** en tarjetas modestas (0,33 s), `-bs 1 -bo 1`, `-ac 512` si la frase dura ≤ ~10 s (si no, `-ac 1500`),
  hilos = todos los del procesador salvo con OBS/emisión abiertos (entonces la mitad). En la RTX: small o turbo (probar CUDA solo si compensa: el zip CUDA pesa ~700 MB).
- **Respaldo**: si Whisper falla o tarda > 3 s, se usa lo que oyó Vosk (como ahora). Nunca bloquear la proyección.
- **Mejorar lo que entiende sin IA**: ampliar sinónimos en `interpret.ts` aprovechando que Whisper escribe bien números, acentos y títulos
  (normalizar «23» y «veintitrés», «Juan 3 16», etc.); búsqueda por parecido de títulos (ya existe).
- **Pruebas**: unitarias de la grabación/normalización; laboratorio con WAV generados (voz de Windows) y luego **micrófono real** del usuario y
  ruido de iglesia; medir CPU/RAM con OBS abierto. Comprobar que SION oye con OBS delante.
- Canales nuevos (lista cerrada + zod): p. ej. `sion:ears` (estado), `sion:earsDownload`, `sion:transcribe` (bytes de audio con tamaño máximo), `sion:earsStop`.

---

## 5. Problemas conocidos y avisos

- **Editor de canciones** (error de la app, no del usuario): las miniaturas de las diapositivas (`.se-thumbs`) quedan aplastadas a una tira de ~20 px y no
  se ven aunque se baje: la vista previa (`.se-preview`, `flex:none`, 16:9 a todo el ancho) se come la altura y `.thumbs` (`flex:1; min-height:0`) se queda
  con lo que sobra. Arreglar en la 0.6.0 (vista previa que se encoja, máx. ~50 %; o columna con su propio desplazamiento y miniaturas con altura mínima).
- El modelo 1.7B a veces dice frases raras («estoy en buen estado»); vigilar tuteo (hay corrección automática).
- En la 940M el modo avanzado tarda segundos; tareas largas (ordenar una canción) 10-30 s.
- La esfera solo se ve dentro de GOD'S FAM hasta que se haga la esfera flotante.
- «Se abre como Electron»: el acceso directo del escritorio arranca `electron.exe .` (modo desarrollo) y no hay `setAppUserModelId`. **Decisión del usuario: dejarlo como está.**
  La versión instalada (`GodsFam.exe`) ya es una app propia.
- Las voces de Windows leen «16:16» como hora (arreglado en `jarvis` con `speakable`).
- Micrófono de sala con eco = peor reconocimiento (mejor micro de solapa o el móvil con pulsar-y-hablar).
- Nada probado todavía con micrófono real ni en el PC de la iglesia.

## 6. Decisiones aplazadas o descartadas (no preparar nada)

- **Perfiles completos por persona**: los quiere, pero **aplazados**.
- Internet y modo híbrido de SION: aplazados. Documentos (Word/Excel/PDF): más adelante. Subtítulos/traducción en directo: aplazados.
- Descartadas: resumen de sermón a versículos, traducción de avisos, cuenta atrás al escenario, versículo del día, pulsar-y-hablar con tecla,
  marcar lo ya cantado, alertas extra (OBS cortado / disco lleno) de momento, controlar por voz volumen/pausa de vídeos (lo prohíbe el maestro).
- Comunicación entre SION, SHALOM y EDÉN: no en esta versión.

## 7. Documentos de referencia (leer en este orden)

1. `CLAUDE.md` (memoria del proyecto) · 2. `docs/SION-IA.md` (plan, decisiones con las palabras del usuario, registro paso a paso, **«Cómo retomar»**) ·
3. Documento maestro de SION: `D:\Descargas\GODS_FAM_Documento_Maestro_Unificado_SION.txt` (si no está, pedírselo al usuario).
   **Precedencia**: las decisiones del usuario apuntadas en `docs/SION-IA.md` mandan cuando amplían o cambian el maestro (p. ej. OBS sí en la 0.6.0);
   lo que el maestro prohíbe y el usuario no ha cambiado sigue prohibido. · 4. `ROADMAP.md`, `ARCHITECTURE.md`, `docs/SION.md` (SION clásico), `docs/MOTION.md`.

## 8. Por dónde empezar

**Paso 1 del plan: oídos nuevos (Whisper) en los dos modos con el interruptor «Oídos mejorados»** (§4). Después, la esfera flotante sobre OBS.
Antes de cada paso: `git pull` en `jarvis`, `typecheck` + unitarias en verde; después: probar, commit + push, apuntar en el registro de `docs/SION-IA.md`.
