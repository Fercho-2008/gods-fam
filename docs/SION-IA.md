# SION con inteligencia (modo avanzado) — decisiones, reglas y plan

Documento de continuidad del proyecto «SION inteligente». Especificación completa del usuario: *GOD'S FAM — Documento maestro
unificado de SION, SHALOM y EDÉN* (v1.0, 23-12-2026; copia del usuario en `D:\Descargas\GODS_FAM_Documento_Maestro_Unificado_SION.txt`).
Aquí se apunta **lo decidido, las reglas que no se rompen y el estado real**. Leerlo antes de tocar nada de SION.

Rama de trabajo: `jarvis`. `main` no recibe nada de esto hasta que el usuario lo valide.

## 1. Decisiones del usuario (23-12-2026)

| Tema | Decisión |
|---|---|
| Ordenadores | **Iglesia**: i5-9600K + RTX 2060 (memoria de vídeo por confirmar con `nvidia-smi`). **Pruebas y visto bueno**: i7-6700K + GeForce 940M. Todo debe funcionar y poder aprobarse en el de la 940M, aunque allí vaya más lento y con un modelo más pequeño. |
| Modelo | Se puede **descargar por Internet una vez** (2-5 GB), avisando antes del tamaño. Se comprueba con huella SHA-256. Debe poder cambiarse por uno mejor más adelante (es un archivo). |
| Internet y IA externa | **Aplazados** a otra versión (búsquedas en la web y modo híbrido). |
| Venta | No se comercializa de momento. Anotar la licencia de cada modelo y voz por si cambia. |
| Micrófono | El elegido en el menú de SION. |
| Primera versión | Imprescindible: **conversar con contexto** («que tenga cerebro»), **usar INSIGHT** («¿qué versículos van con el arrepentimiento?» → los dice) y **ofrecer acciones** («¿quiere que lo añada al servicio o lo proyecte?»). Asistencia guiada sí; documentos (Word/Excel/PDF) más adelante. |
| Con OBS transmitiendo | **Se adapta solo**: detecta OBS / la transmisión y usa menos tarjeta y procesador (responde algo más lento); la emisión nunca se resiente. |
| Descargar el cerebro | **A los 5 minutos** sin hablarle (se libera RAM y memoria de vídeo; volver a cargarlo tarda unos segundos). |
| OBS en la iglesia | Codifica con la **tarjeta (NVENC)**: la IA debe dejar hueco de sobra en la RTX 2060 (memoria de vídeo y uso). |
| Personalidades | SION, SHALOM y EDÉN según la sección 20 del documento maestro; siempre «usted». No volver a pedirlas. |

## 2. Recursos: reglas que no se rompen

Petición del usuario: **al apagar SION o su modo avanzado se tiene que notar la diferencia**; y en la iglesia GOD'S FAM convive
con **OBS** y **Google Chrome** (transmisión en YouTube), que no se pueden sobrecargar.

1. **Apagado de verdad, no en pausa.**
   - SION apagado: sin micrófono, sin reconocimiento, sin vigilar dispositivos (ya es así desde la 0.5.0) y sin cerebro.
   - Modo avanzado apagado: el programa del cerebro **no existe** (proceso cerrado): 0 MB de RAM y 0 MB de memoria de vídeo.
   - Criterio de aceptación: con SION apagado la memoria de GOD'S FAM es la misma que sin SION (±10 MB), medida con `tests/lab/memoria.mjs`.
2. **El cerebro es un programa aparte** (llama.cpp, licencia MIT) que GOD'S FAM arranca y cierra. Si se cuelga o se queda sin
   memoria, la proyección sigue y SION pasa al modo clásico. Al cerrar GOD'S FAM, se cierra también.
3. **Se descarga de la memoria cuando no se usa**: tras 5 minutos sin hablarle (decisión del usuario) se cierra
   y libera RAM y memoria de vídeo; la siguiente pregunta lo vuelve a cargar (unos segundos).
4. **Convivir con OBS y Chrome en la iglesia**:
   - Prioridad baja del proceso del cerebro (Windows le da antes el procesador a OBS, Chrome y la proyección).
   - Límite de hilos del procesador (deja núcleos libres) y límite de memoria de vídeo: el modelo se elige para que quede
     **reserva para OBS, Chrome y la proyección** (cifra a medir en el PC de la iglesia con todo abierto).
   - Vigilancia con lo que ya mide CHECK (GPU por `typeperf`, fotogramas perdidos de la proyección `perf:report`): si sube
     demasiado mientras piensa, baja la carga o espera y avisa. **La transmisión y la proyección van siempre primero.**
5. **Perfil por ordenador**, detectado solo (tarjeta y memoria): modelo pequeño en el procesador para la 940M, modelo mayor
   en la tarjeta para la RTX 2060. Se puede cambiar a mano.
6. **Se ve lo que gasta**: la ventana de SION muestra si el cerebro está cargado y cuánto ocupa.

## 3. Arquitectura acordada (resumen)

- **Órdenes conocidas = modo clásico actual** (instantáneas, sin IA). La IA solo entra cuando el clásico no entiende o es una conversación.
- **Herramientas** con lista cerrada, parámetros validados (zod, como el resto del IPC) y permisos: consultar libre; proyectar solo
  si se pide; borrar o cambiar ajustes, con confirmación. Reutiliza `src/renderer/sion/executor.ts` y los canales existentes.
- **INSIGHT, Biblia, canciones, servicio, fondos y CHECK** como primeras herramientas.
- **Memoria** en tablas propias de la base de datos (búsqueda FTS5 que ya usamos), consultable y borrable por el usuario.
- **Chat de texto** dentro de la ventana de SION (misma conversación que la voz). Sin segunda esfera ni ventana nueva.
- **Asistencia guiada**: SION lee la propia interfaz de GOD'S FAM (es nuestra), sin OCR ni capturas de pantalla.

### Tres asistentes, un solo cerebro

- SION, SHALOM y EDÉN usan **el mismo modelo**, cargado una sola vez. Lo que cambia es su **ficha de personalidad** (instrucciones
  + ejemplos de cómo habla, sacados de la sección 20 del documento maestro) y su **voz**. Cambiar de asistente no gasta más memoria:
  solo cambia la ficha (como mucho, unos segundos la primera respuesta).
- Cada uno lleva su propia conversación activa (al cambiar, el nuevo empieza de cero); comparten la memoria duradera autorizada.
- En el modo clásico, cada uno tiene también sus frases propias (sin IA).
- Las fichas son archivos de texto del programa: se pueden pulir sin tocar el código ni el modelo.

### Cómo hablan (decisiones del usuario, 23-12-2026)

- Tratamiento: **«señor»**, siempre de usted.
- **Respuestas cortas** por defecto; si se le pide que lo explique, **más largas** (solo para esa pregunta / la sesión).
- **Saludo solo la primera vez** que se le llama tras abrir GOD'S FAM. Las siguientes veces («Oye Sion» después de cerrarse la
  conversación) **no dice nada: escucha la orden al momento** (la esfera lo muestra), para poder proyectar algo inmediatamente.
- **Puede explicar la Biblia si se le pregunta** («¿qué significa este versículo?»), siempre con el texto sacado de las Biblias
  instaladas (regla de oro de abajo).
- **Humor**: sutil y ocasional por defecto, **ajustable en los ajustes de SION** (p. ej. sin humor / sutil / más).
- **Voces**: las de Windows suenan robóticas. Quiere **voces naturales, gratis y ligeras**, y **la misma voz también en el modo
  clásico** (la voz es independiente del cerebro: se usa con o sin IA). Las de Windows quedan como respaldo si falla.
  Candidatos a probar en el PC de la 940M: **Piper** (motor MIT de la versión 2023; la nueva es GPL), muy ligero en el procesador,
  voces de España (davefx, sharvard, carlfm…; licencia de cada voz por anotar) y **Kokoro** (Apache-2.0, voces en español,
  más pesado). Se elige escuchándolas y midiendo cuánto tarda y gasta. Solo se cargan mientras habla.

### Comportamiento en el culto y memoria (decisiones del usuario, 23-12-2026)

- **Activación en directo: «Oye Sion» funciona igual con o sin directo** (el usuario acepta el riesgo de que «Monte Sion» en
  canciones o predicaciones lo despierte). Aun así: exigir la frase completa «Oye Sion» (nunca «Sion» suelto) y, si al
  despertarse por error no oye una orden, se vuelve a dormir sin decir nada ni hacer nada.
- **Avisos de problemas durante el culto: en pantalla Y con voz.** Obligatorio un **botón grande y claro «SILENCIAR SION»**
  (por si la salida va a los altavoces de la sala), y elegir **micrófono y altavoces** propios en los ajustes de SION.
- **Proyectar**: «proyecta …» sale **directo a la pantalla** al momento; «prepara …» lo deja en Preparado y se envía con
  el botón o diciéndole «envíalo».
- **Preparar el culto con una lista**: lo **añade al servicio abierto**, en el orden dicho. Si se le dice «borra eso del
  servicio» (o «quita la segunda canción»), lo quita directamente (se puede deshacer con Ctrl+Z, ya existe), sin preguntar.
- **Texto de lo que dice**: siempre escrito en la ventana de SION, junto a la esfera; las listas largas, enteras por escrito.
- **INSIGHT**: dice en voz **los 3 pasajes principales** y muestra la lista completa por escrito para elegir («el segundo»).
- **Leer la Biblia en voz alta**: solo si se le pide que lo lea («léeme Juan 3:16») o pregunta cuál es o qué dice
  («¿cuál es Juan 3:16?»). Si solo se pide proyectar o buscar, no lo lee. Usa la traducción activa o la que se diga.
- **Memoria**: lo que se le pide recordar («recuerda que…») lo guarda directamente; si él nota algo útil, **pregunta antes**
  («¿quiere que lo recuerde?»). Todo visible, corregible y borrable en sus ajustes.

### Voces: prueba del 23-12-2026 y decisiones

**Decisión del usuario**: SION, SHALOM y EDÉN tienen **cada uno su voz fija** (no se elige en los ajustes). Las tres voces se
**descargan con la actualización** como complemento (tamaño avisado antes y huella SHA-256 comprobada, igual que el modelo);
no van dentro del instalador. Se usan en el modo clásico y en el avanzado. Si fallan, voz de Windows.

**Prueba en el PC de la 940M (i7-6700K)**, misma frase de cada asistente con cada voz. Muestras y página para escucharlas en
`C:\Users\82sev\Desktop\APP\sion-voces-prueba\escuchar.html` (fuera del repositorio; las voces no se suben).

| Motor y voz | Tamaño | Tiempo por frase (~6 s de audio) | Memoria mientras habla | Licencia |
|---|---|---|---|---|
| Piper · davefx (hombre) | 60 MB | 1,1-1,2 s (incluye cargar la voz) | 126-141 MB | CC0 |
| Piper · sharvard hombre / mujer (mismo archivo) | 73 MB | 1,1-1,3 s | 142-159 MB | CC BY 3.0 (citar autoría) |
| Piper · carlfm (hombre, calidad baja) | 27 MB | 1,0 s | 97-109 MB | por comprobar |
| Piper · mls 10246 / mls 9972 | 60 MB c/u | 1,6-2,0 s | 185-210 MB | CC BY 4.0 |
| Kokoro (sherpa-onnx) · ef_dora, em_alex, em_santa | 334 MB | — | — | Apache-2.0 |

- **Piper** (motor de 2023, MIT): ligero y rápido incluso en la 940M; dentro del programa irá aún más rápido porque la voz se
  queda cargada mientras habla. **Es el elegido como motor.**
- **Kokoro**: descartado de momento. Con sherpa-onnx su español no funciona tal cual (solo trae diccionario inglés y chino;
  se saltaba las palabras españolas). Necesitaría convertir el texto a fonemas por nuestra cuenta; además pesa 334 MB.
- Hay voces de Piper más nuevas (reentrenadas) que piden Piper 1.5, que es GPL: no se usan mientras no se decida otra cosa.
- ✅ **VOCES DEFINITIVAS (23-12-2026, tercera ronda; sustituye a lo de abajo):**
  | Asistente | Voz | Archivo | Licencia | Motor |
  |---|---|---|---|---|
  | SION | **Bruno** (Dancenteno, España, cálida y cercana, conversacional; diseñada con Qwen3-TTS) | `Dancenteno/voz-bruno-piper` → `es_ES-bruno-ultimo-medium.onnx` (+ `.json`), ~63 MB; silencio entre frases 0,3 s | Apache-2.0 | Piper 1.5 (o sherpa-onnx) |
  | SHALOM | **claude mejorada** (México) | `HirCoir/Piper-TTS-Spanish` → `es_MX-claude-14947-epoch-high.onnx` (+ `.json`), 63 MB | Apache-2.0 (según el espacio; sin ficha propia) | Piper actual |
  | EDÉN | **sharvard mujer, tono más agudo** (España) | `rhasspy/piper-voices` v1.0.0 → `es_ES-sharvard-medium` speaker 1; `length_scale 1.0, noise_scale 0.75, noise_w 0.9`, tono ×1,09 | CC BY 3.0 (citar autoría) | Piper actual |
  Total a descargar con la actualización: ~200 MB. Créditos en «Acerca de»: Dancenteno (Bruno), HirCoir (claude), sharvard (Universidad de Edimburgo).
- (Historial) **ELEGIDAS por el usuario (23-12-2026, segunda ronda)**:
  - SION = **davefx · versión nueva** (`main/es/es_ES/davefx/medium`, CC0) — «tiene más entonación», pero se le nota eco.
    **Ajuste elegido**: el normal del modelo + **0,3 s de silencio entre frases** (`--sentence-silence 0.3`).
  - SHALOM: la versión «calmada» (duración 1,08) «parece tonta». **Ajuste elegido: «cercana»** (algo más viva, sigue tranquila):
    `--length-scale 0.97 --sentence-silence 0.25 --noise-w 0.8 --noise-scale 0.7`.
  - EDÉN: **elegida «sharvard mujer, tono más agudo (España)»**, hecha con la versión ACTUAL (v1.0.0) de sharvard, no la nueva:
    speaker 1, `--length_scale 1.0 --noise_scale 0.75 --noise_w 0.9` y tono +9 % (frecuencia de reproducción × 1,09).
    Ojo: así hacen falta los dos archivos de sharvard (actual para EDÉN, nuevo para SHALOM; 73 MB cada uno).
  - El usuario señala modelos posiblemente mejores en https://huggingface.co/spaces/HirCoir/Piper-TTS-Spanish (voces de la
    comunidad para Piper): revisar calidad, procedencia y licencia de cada una antes de usarlas.
    Revisado el 23-12-2026: el espacio dice Apache-2.0 (sin detalle por voz). Tiene `es_MX-claude-14947-epoch-high` (claude de
    México más entrenada), `es_MX-gevy-10196-epoch-high` (procedencia desconocida), `es_MX-cortana-…` y `en_us-jarvis_ucm-high`.
    **Cortana y JARVIS NO se usan**: imitan voces de personajes de marcas o películas (derechos de imagen y de autor).
    claude mejorada y gevy funcionan con el Piper actual (MIT); comparación en `sion-voces-prueba\hircoir.html`. Todas con acento de México.
    La app del espacio lista 23 voces más (descargadas de otros repositorios). **La única de España es «Nate», imitación de la voz
    de Nate Gentile (persona real) → NO se usa**, igual que las que imitan a otras personas o marcas (Veritasium, LucasMelor,
    Doc Tops, Microsoft Elena, Cortana). El resto son de Latinoamérica. **Decisión del usuario: la voz tiene que ser de España.**
  - El usuario insiste en más voces (aunque sea solo para su PC y la iglesia): la de Nate Gentile sigue sin usarse (persona
    real sin permiso; además las actualizaciones son públicas). **Fuente legal encontrada: Dancenteno en Hugging Face**
    (https://huggingface.co/Dancenteno), voces Piper de España (necesitan Piper 1.5): unas **diseñadas con Qwen3-TTS** a partir
    de una descripción (no imitan a nadie; Apache-2.0): Creador, Líder, Bruno, Atlas, Mateo, Homero (hombres), Alba, Sabina, Calma
    (mujeres); otras de **audiolibros de LibriVox (dominio público, CC0)**: Victor, Epachuko, Angelina. Comparación en
    `sion-voces-prueba\mas-voces.html` (también las latinoamericanas). Descartadas: Luna, Nico y Leo (voces infantiles) y las de
    `AIHeaven/piper_unofficial_voices` (imitan voces comerciales: Nokia, XP, Dalia…).
  - Opción futura para voces de España mejores: **voces propias**, grabando a voluntarios de la iglesia (con su permiso por
    escrito) y afinando un modelo Piper con ellas. Lleva trabajo (horas de grabación y de entrenamiento), pero sería legal y único.
  - SHALOM = **sharvard mujer · versión nueva** (`main/es/es_ES/sharvard/medium`, speaker 1, CC BY 3.0).
  - EDÉN = **sharvard mujer con tono más agudo** (misma voz que SHALOM, tono +9 % cambiando la frecuencia de reproducción y más viva).
  - Problemas que nota en todas: **eco, entonación y pausas raras**. Mejoras previstas: ajustes del modelo (ruido, duración,
    silencio entre frases; ver `sion-voces-prueba\ajustes.html`) y **preparar el texto** antes de leerlo (frases cortas, números y
    citas bíblicas en palabras, pausas con la puntuación). Mejorará algo, no hasta sonar humano.
  - Como las versiones nuevas piden el motor nuevo: **probar a ejecutarlas con sherpa-onnx (Apache-2.0, sin Python)**, que admite
    modelos Piper; así se evita meter Python y la GPL en GOD'S FAM. Si no se puede, Piper 1.5 como programa aparte cumpliendo la GPL.
- (Antes) Indicadas de momento, NO definitivas (23-12-2026): SION = **sharvard hombre** (speaker 0); SHALOM = **sharvard mujer** (speaker 1).
  El usuario quiere escuchar todas las voces antes de decidir: página `sion-voces-prueba\todas-las-voces.html` (todas las voces
  españolas de Piper: España, México, Argentina; actuales y «versión nueva» reentrenada).
- Las «versiones nuevas» (sharvard, davefx, carlfm medium) **solo funcionan con Piper 1.5+**, que es **GPL-3.0** (probado con
  piper-tts 1.9.2). Si el usuario elige una, Piper iría como programa aparte (no mezclado con el código de GOD'S FAM) cumpliendo
  la GPL; hay que revisarlo antes de distribuirlo.
  Las dos van en el mismo archivo (`es_ES-sharvard-medium`, 73 MB, CC BY 3.0 → citar autoría en «Acerca de»).
  **Descartadas**: mls 10246 y mls 9972 («reproducen cosas raras»). EDÉN: opciones en `sion-voces-prueba\eden.html`
  (A sharvard mujer más viva, B sharvard mujer más aguda —se sube el tono cambiando la frecuencia del audio—, C daniela
  de Argentina, D claude de México).
- (Antes) Pendiente: que el usuario elija las tres voces escuchando la página (en España hay pocas voces de mujer: sharvard mujer es
  la principal; si hacen falta dos distintas, se diferencia una con velocidad y tono).

### Regla de oro con la Biblia

- **El modelo nunca escribe versículos de memoria** (los modelos pequeños se los inventan o los cambian). Todo texto bíblico y
  toda cita sale de las Biblias instaladas o de INSIGHT mediante herramientas; si no lo encuentra, lo dice.

## Pruebas de concepto (23-12-2026, PC de la 940M: i7-6700K, 16 GB, todo en el procesador)

Carpetas fuera del repositorio: `C:\Users\82sev\Desktop\APP\sion-cerebro-prueba` (llama.cpp b13661 CPU x64, 26 MB, MIT +
modelos) y `sion-voces-prueba`. Script de la prueba: conversación + 3 herramientas simuladas (`insight_buscar`,
`proyectar_pasaje`, `anadir_al_servicio`) con la ficha de SION; llama-server con `--jinja`, 4 hilos, prioridad baja,
contexto 4096, Qwen3 sin «modo pensar» (`enable_thinking:false`).

| Prueba | Qwen3-1.7B Q8_0 (1,7 GB) | Qwen3-4B Q4_K_M (2,3 GB) |
|---|---|---|
| Carga del modelo | 1,6 s | 3,8 s |
| Velocidad | ~10 palabras/s (tokens/s) | ~7 tokens/s |
| Saludo (1.ª pregunta, procesa la ficha y herramientas) | 12,8 s | 20 s |
| «¿Qué versículos van con el arrepentimiento?» | ✅ pide `insight_buscar("arrepentimiento")` en 3,1 s | ✅ igual, 4,5 s |
| Contesta con el resultado y ofrece proyectar | ✅ 10 s (pero se le escapó un «¿Quieres…?» = tuteo) | ✅ 13 s, siempre de usted |
| «El de Juan, proyéctalo» (contexto) | ✅ `proyectar_pasaje("1 Juan 1:9")` 5,2 s | ✅ igual, 7,3 s |
| «¿Qué significa Juan 3:16?» | explica de memoria (sin citar texto) | ✅ pide buscar el pasaje antes (cumple la regla) |
| Memoria del proceso | 2,3 GB | 4,8 GB |

Conclusiones:
- **Funciona en el PC de pruebas**: entiende, usa herramientas y mantiene el contexto. Respuestas de 3 a 13 s (la primera
  más lenta; llama-server reaprovecha la ficha en las siguientes).
- **940M → Qwen3-1.7B** (probar la versión Q4_K_M, ~1,1 GB, más rápida y ligera). Hay que vigilar el tuteo (ejemplos en la ficha
  y corrección automática de «quieres/puedes…»).
- **Iglesia (RTX 2060) → Qwen3-4B en la tarjeta** (~2,5 GB de memoria de vídeo, mucho más rápido); 8B solo si la tarjeta es de
  12 GB y OBS deja hueco. Medir allí.
- **Voz de Bruno con sherpa-onnx: NO funciona** (las voces «nuevas» de Piper usan fonemas de varios caracteres, p. ej. «aɪ»,
  que sherpa no lee). Bruno necesita Piper 1.5 (GPL-3). Nota: el Piper antiguo (MIT) también lleva espeak-ng, que es GPL, así
  que la GPL ya estaba presente en cualquier opción con Piper: se usará **como programa aparte** (no mezclado con el código de
  GOD'S FAM), con su licencia y enlace al código. Revisar si algún día se vende.

## Tamaño (estimación, 23-12-2026)

- Hoy (0.5.0): instalador **140 MB**; instalado ronda los 400 MB (Electron + modelo de voz de SION clásico).
- Con SION inteligente: el instalador sube poco (llama.cpp CPU 26 MB; Piper 1.5 ~60-100 MB). Lo grande se descarga aparte
  y solo si se activa: voces ~200 MB; cerebro ~1,1-1,7 GB (940M) o ~2,5 GB (+ motor CUDA 230-400 MB) en la iglesia.
  Total en disco con todo: ~2-2,5 GB en el PC de pruebas, ~3,5-4 GB en el de la iglesia.

## 4. Lo difícil o limitado (dicho al usuario)

- Con la 940M el modo avanzado irá lento (segundos por respuesta) y la voz libre entenderá peor que el chat escrito.
- En la iglesia, la RTX 2060 se comparte con OBS: el tamaño del modelo lo decide la reserva que hay que dejar.
- Micrófono de sala con eco = reconocimiento pobre (el móvil o un micro de solapa lo arreglan).
- Voces neuronales: velocidad y pausas sí; énfasis y entonación por palabra, prácticamente no. Licencias de voces por revisar
  (la versión reciente de Piper cambió a GPL).
- GitHub no admite archivos de más de 2 GB: el modelo se baja de su página original, comprobado con huella.
- No existe «pantalla de escenario» en GOD'S FAM; la detección de vídeo congelado es parcial. SION no controla lo que no existe.

## 5. Plan de la primera versión

| Paso | Qué | Estado |
|---|---|---|
| 1 | Cerebro aparte (llama.cpp), perfiles por PC, descarga con aviso, cierre al apagar y por inactividad, prioridad baja | ✅ probado (tests/lab/cerebro.mjs) |
| 2 | Conversación: chat en la ventana de SION + voz, contexto, «usted», personalidades. **El cerebro entiende la frase entera** (transcripción de Vosk) en vez de buscar palabras clave: «proyecta», «ponme», «saca», etc. | ⏳ siguiente |
| 2b | **Oídos mejores** (petición del usuario, 23-12-2026: «que no se te olvide»): Whisper local (whisper.cpp, modelo small/base en español) para el modo avanzado; Vosk se queda para «Oye SION» y las órdenes exactas. Medir en la 940M antes de elegir modelo; misma regla de recursos (proceso aparte, 0 MB apagado). | ⏳ justo después de la 2 |
| 2c | **Estética del SION clásico** (petición del usuario): el chat y los estados del modo avanzado usan la esfera, colores y nombres de SION / SHALOM / EDÉN tal como en el modo clásico. SION = rojo y dorado juntos (no solo naranja). **La esfera reacciona mucho y se nota** cuando habla el usuario (volumen del micrófono) y cuando habla el asistente (volumen de su voz). | ⏳ con la 2 y al final |
| 3 | Herramientas con permisos: INSIGHT, Biblia, canciones, servicio, preparar/proyectar, fondos, CHECK | 🟡 hecho lo principal (ver registro); faltan permisos finos y más apartados |
| 4 | Memoria duradera (ver, corregir, borrar) | ⏳ |
| Después | Voz libre mejor (Whisper) y voces naturales, preparación del culto, avisos, asistencia guiada | ⏳ |

Presupuesto estimado: los pasos 1-4 ≈ una semana del plan Pro del usuario.

## 6. Registro

- 23-12-2026: documento maestro recibido; auditoría inicial, respuestas del usuario y reglas de recursos apuntadas. Sin código aún.
- 23-12-2026: **Pieza 1 hecha** (rama jarvis, commits bc213cb…). Punto de recuperación: etiqueta `punto-antes-sion-ia`.
  `src/shared/sion/brain.ts` (catálogo con huellas SHA-256, perfil por PC), `src/main/sion/brain.ts` (SionBrain: descarga
  comprobada solo desde GitHub/Hugging Face, llama-server en 127.0.0.1 y puerto libre, prioridad baja, cierre al apagar,
  a los 5 min sin uso y al salir), canales `sion:brain/brainDownload/brainChat/brainStop` + evento `sion:brain`, ajuste
  `sion.advanced` (apagado), apartado «Modo avanzado» en el panel de SION (`BrainPanel.tsx`).
  Prueba real en el PC de la 940M (`node tests/lab/cerebro.mjs`): 10/10. Detecta «Tarjeta modesta (NVIDIA GeForce 940M)» →
  Qwen3 1.7B; primera respuesta 5,3 s con arranque, siguiente 0,8 s; 2294 MB cargado; al apagar el modo, apagar SION o
  cerrar GOD'S FAM no queda ningún proceso. **Visto**: con un aviso de sistema simple tutea («¿Cómo puedo ayudarte?»):
  la pieza 2 debe forzar «usted» (ficha de personalidad con ejemplos y corrección del texto si se escapa).
  Petición del usuario: el modo clásico entiende mal («proyecta» no lo pilla); el cerebro debe entender casi todo y
  acceder a TODOS los apartados de GOD'S FAM (herramientas en la pieza 3).
- 23-12-2026: **Pieza 2 (conversación) hecha en su base**. `src/shared/sion/persona.ts` (fichas, herramientas orden/buscar,
  corrección del usted), `src/renderer/sion/converse.ts` (conversación por asistente, 10 min de memoria corta, precalentado al
  decir «Oye …» o abrir el chat, redes de seguridad: herramienta escrita como texto, otro alfabeto → reintento, nunca afirma
  haber hecho algo sin hacerlo), controlador: con modo avanzado, lo que no es orden exacta (named/unknown/maybe) va al cerebro;
  si el cerebro falla, modo clásico. Chat escrito en la ventana de SION (rojo y dorado). `node tests/lab/conversacion.mjs`: 5/5
  en la 940M. Tiempos: la primera lectura de instrucciones cuesta ~18 s (por eso se precalienta); luego 3-9 s por pregunta;
  órdenes exactas al instante. Visto: el 1.7B a veces responde raro («estoy en buen estado»); temperatura 0,25.
  Falta de la pieza 2: ajuste del humor en el panel, saludo solo la primera vez con el cerebro, voces naturales (después).
- 23-12-2026: **Pieza 3 (herramientas), primera tanda**. INSIGHT (`src/shared/sion/insightTool.ts`: «¿qué versículos van con…?» va
  directo sin cerebro; dice 3 en voz, lista completa escrita; «la segunda» prepara ese pasaje), servicio (añadir una o varias cosas,
  «borra eso del servicio» con Ctrl+Z, «qué hay en el servicio»), fondos por nombre (canciones/Biblia/ambos), avisos (guardados o
  nuevos), reloj, temporizadores, abrir CHECK. Todo son intenciones nuevas de `interpret.ts`: valen también en el modo clásico.
  `tests/lab/conversacion.mjs` 11/11 con el cerebro real. Pendiente: permisos (qué puede hacer solo y qué debe preguntar), cámaras,
  presentaciones, alertas del culto habladas, preparar un culto entero.
- 23-12-2026 (tarde): **estética** (color de «pensando» por asistente en `assistants.ts` → `thinking`: SION dorado, SHALOM celeste,
  EDÉN turquesa; la esfera late con la voz hasta un 22 % solo con transform; teñido un poco más marcado; chat rojo y dorado; capturas
  de los tres con `GF_ESFERA=1 node tests/lab/conversacion.mjs <carpeta>`). En el laboratorio sin micrófono la esfera sale naranja =
  estado «error» (sin micrófono), no es un fallo. **Ajuste del humor** (`sion.humor` none/subtle/more, selector en el panel).
  **Permisos** (`src/shared/sion/permissions.ts`): lo delicado que el cerebro pide sin que el usuario lo haya dicho con sus palabras
  se pregunta antes («¿Pongo la pantalla en negro?»); nunca proyecta sin pedirlo (lo deja en Preparado). Prueba real 11/11.
  ~~SIGUIENTE: pieza 4~~ HECHO (ver abajo). Plan original de la memoria: «recuerda que…» / «qué recuerdas» / «olvida…», archivo en %APPDATA%\GodsFam\sion\memoria.json
  (proceso principal, canales sion:mem*), se mete resumida en la ficha del cerebro, compartida por los tres; preguntar antes de
  guardar algo que el cerebro haya notado por su cuenta. Luego: oídos (Whisper), voces naturales, preparar un culto entero, alertas
  habladas, saludo solo la primera vez, informe final. Semana de créditos al 83 % (se renueva el 24-12 a las 02:00); parar sobre el 95 %.
- 23-12-2026: **Pieza 4, memoria duradera** ✅: `src/main/sion/memory.ts` (`%APPDATA%\GodsFam\sion\memoria.json`, máx. 60, escritura
  segura), canales `sion:memList/memAdd/memRemove`, `renderer/sion/memoryStore.ts`, intenciones `memAdd/memList/memForget` (valen en el
  modo clásico), las 12 últimas van en la ficha del cerebro, lista con «Olvidar» en el panel. Si el cerebro quiere guardar algo que el
  usuario no pidió recordar, pregunta antes. Prueba real 14/14 (incluye «¿Cómo se llama el pastor?» → «Andrés»). 216 unitarias.
  **SIGUIENTE**: 2b oídos (Whisper) o voces naturales (Piper); luego preparar un culto entero, alertas habladas, saludo, informe final.
- 23-12-2026: **2b Oídos, medición en la 940M** (i7-6700K, CPU, frase de 6 s generada con la voz de Windows):
  whisper.cpp oficial **b5907** `whisper-blas-bin-x64.zip` (20,9 MB, sha256 98a4691eb23a3a2afe91b0773bea5b2b4bcd5e7432a49e588724e84268711f11),
  trae `whisper-server.exe`. Modelos de huggingface.co/ggerganov/whisper.cpp (huellas = las LFS de Hugging Face):
  `ggml-base-q5_1.bin` 57 MB sha256 422f1ae452ade6f30a004d7e5c6a43195e4433bc370bf23fac9cc591f01a8898 → **~1,0 s por frase, 179 MB**;
  `ggml-small-q5_1.bin` 181 MB sha256 ae85e4a935d7a567bd102fe55afc16bb595bdb618e11b2fc7591bc08120411bb → **~3,4 s por frase, 381 MB**.
  Los dos transcriben perfecto «Proyecta el salmo 23 y luego pon la canción cuán grande es Él en el servicio de hoy» (Vosk falla en
  estas). Con 4 hilos, servidor residente (la primera carga ~1-2 s). Alternativas grandes (RTX): medium-q5_0 514 MB
  (19fea4b3…220f), large-v3-turbo-q5_0 547 MB (39422170…a7e2).
  **Diseño propuesto**: Vosk sigue SOLO para «Oye SION» (siempre encendido, barato); tras despertar, el audio de la frase va al
  proceso principal → `whisper-server` en 127.0.0.1 (mismo patrón que el cerebro: descarga verificada, se cierra a los 5 min sin uso,
  0 MB apagado). base en tarjetas modestas, small (o turbo con CUDA) en la RTX. Si Whisper falla, se usa lo que oyó Vosk.
  Pendiente: probar con voz real por micrófono y ruido de iglesia, y programarlo.
- 23-12-2026: **Whisper más rápido** (el usuario pidió que tarde menos). Medido en la 940M, frase de 6 s, servidor residente:
  base 4 hilos 1,04 s → 8 hilos 0,83 s → + `-bs 1 -bo 1` igual → **+ `-ac 512` (ventana de audio corta, ~10 s) 0,33 s** sin perder
  calidad. small con todo 1,03 s (perfecto). tiny 0,2 s pero se equivoca («proyecto al salmo», «Cuán Grande se le»): descartado.
  **Decisión técnica**: base + `-bs 1 -bo 1`, `-ac` según lo que dure la frase (512 hasta ~10 s, 1500 si es más larga), hilos =
  todos los del procesador salvo con OBS/emisión abiertos (entonces la mitad). En la RTX: small o turbo igual de rápidos con CUDA.
- 23-12-2026: **DECISIÓN DEL USUARIO — el modo clásico también recibe las mejoras, SIN cerebro**. Palabras del usuario: «quiero que los
  oídos nuevos y mejores además de las voces se actualicen en el modo clásico también… además los colores y el tamaño cuando se habla
  también. Y lo de que transcriba, entienda y sea más rápido también, pero no debe ser IA sino un asistente».
  Qué significa: con el modo avanzado APAGADO, SION clásico usa igualmente **Whisper** para oír (tras «Oye SION»), las **voces
  naturales** (Bruno / claude mejorada / sharvard) y la **esfera** con colores de «pensando» y latido con la voz (esto ya vale en los dos
  modos: la esfera es la misma). Lo que NO lleva el clásico: el cerebro (modelo de lenguaje), conversación libre ni memoria con
  razonamiento; entiende con las reglas de `interpret.ts` (órdenes exactas, ampliables) y responde con frases fijas. Whisper solo
  convierte voz en texto (no conversa ni decide). Por tanto Whisper y las voces van en un interruptor propio de SION («Oídos mejorados»,
  «Voz natural»), independiente del modo avanzado. Para que «entienda más» sin IA: ampliar sinónimos y frases en `interpret.ts` y
  aprovechar que Whisper escribe bien (números, acentos, títulos), y tolerancia por parecido al buscar títulos (ya existe).
- 23-12-2026: **Decisiones del usuario (concreción)**:
  1. **Perfiles**: quiere perfiles COMPLETOS por persona (ajustes, bibliotecas…), pero **aplazado**: no preparar nada todavía.
  2. **CHECK con SION**: SION usa lo mismo que el apartado CHECK de GOD'S FAM (`runCheck`) y avisa por niveles: críticos,
     advertencias y recomendaciones. Con «haz un chequeo», «comprueba todo» o parecido, entra en CHECK, lo ejecuta y dice qué pasa
     (resumen hablado + detalle escrito). Añadir a CHECK lo de SION (micrófono, oídos, voces, modelos descargados, memoria libre).
  3. **Alertas habladas durante el culto**: p. ej. «el temporizador acaba en 10 segundos», «la cámara se ha desconectado»,
     «el vídeo termina en 10 segundos». **Botón de fácil acceso para que SION no hable** (silenciar SION), siempre a la vista.
  4. **Preparar un culto entero**: SÍ. SION pregunta paso a paso qué canciones añadir al servicio, qué fuentes (cámaras) y qué
     imágenes o vídeos. Si el usuario dice «no» (o «déjalo»), lo deja en paz y no insiste.
  5. **Funciones nuevas aprobadas** (ligeras; silencio y recordatorios también en el clásico, sin IA):
     - **Preguntas sobre el programa**: «¿cómo se pone un fondo?» → lo explica o enseña dónde está. **SOLO en el modo avanzado**
       (corrección del usuario, 23-12-2026: no va en el clásico).
     - **Modo silencio**: responde solo con texto en pantalla, sin voz (momentos de oración). Puede ir con el botón del punto 3.
     - **Recordatorios amables**: «Señor, faltan 5 minutos para empezar y la proyección no está abierta».
- 23-12-2026: **Ideas nuevas: decisión del usuario**
  - ✅ **Canción desde letra pegada** (modo avanzado): la divide en estrofas/coro/puente, quita repeticiones, mayúsculas, y **corrige
    faltas de ortografía** mostrando cada cambio subrayado para aceptarlo o editarlo (como el corrector del teclado). Nada se guarda
    sin revisión del usuario.
  - ✅ **Buscar canciones por lo que dicen** (modo avanzado): «la que habla de un río», «una de adoración lenta».
  - ✅ **Explicar los errores de CHECK** en palabras sencillas (modo avanzado).
  - ✅ **Volver atrás por voz**: «vuelve atrás» / «la anterior» = devolver la pantalla a lo de antes (como Ctrl+Z de lo proyectado).
  - ✅ **Favoritos por voz**: «pon el fondo de siempre», «el aviso de la ofrenda» (se guardan una vez con un nombre).
  - ✅ **Deshacer y rehacer por voz**: «deshaz eso» (Ctrl+Z) y «rehaz» / «vuelve a hacerlo» (Ctrl+Mayús+Z) de lo último que hizo SION.
  - ✅ **Registro «lo que hizo SION hoy»**.
  - ❌ Descartadas: resumen de sermón a versículos, traducción de avisos, cuenta atrás al escenario, versículo del día, pulsar-y-hablar.
- 23-12-2026: **Esfera flotante sobre otros programas** (aprobada): cuando SION escucha/piensa/habla y GOD'S FAM no está delante
  (OBS, Chrome, Photoshop…), aparece encima de todo la esfera **y también la línea que recorre el borde y el teñido de la pantalla**,
  como dentro de GOD'S FAM. Ventana transparente, siempre encima, que no recoge clics y solo existe mientras SION está activo (0 al
  terminar). En los dos modos. Probar con OBS delante (SION ya oye y responde en segundo plano: ventana oculta sin freno).
- 23-12-2026: **Corregido** (`src/shared/sion/speech.ts`): SION decía otra cita distinta de la proyectada (p. ej. proyectaba Juan 16:16
  y decía otra cosa) porque la voz de Windows lee «16:16» como una hora. Ahora dice «Juan 16, versículo 16» (y «versículos 1 al 6»).
  Vale en los dos modos. Pendiente que el usuario lo oiga en su PC.
- 23-12-2026: **Más decisiones del usuario**:
  - Alertas extra: de momento no. **OBS**: explicado que GOD'S FAM podría vigilar OBS con su conexión local integrada (obs-websocket,
    viene con OBS 28+, 127.0.0.1:4455, con contraseña, solo escucha avisos: casi 0 de carga) para avisar «el directo se ha cortado»,
    «se pierden fotogramas», «la grabación se ha parado». Pendiente de que el usuario diga si lo quiere.
  - **Volumen de SION**: el mismo siempre, ajustable en los ajustes (ya existe el volumen del asistente).
  - **Menú Configuración → «Actualizaciones…»** (aclarado por el usuario con captura): nueva opción debajo de «Atajos de teclado»
    que abre directamente el apartado de actualizaciones de GOD'S FAM (hoy solo se llega por Preferencias). Va en la 0.6.0.
  - **Esfera flotante sobre otros programas**: en la misma posición que el usuario configuró en GOD'S FAM (posX/posY del asistente).
  - **Nombre de la versión** (lo decide Claude): **GOD'S FAM 0.6.0 · «SION inteligente»**. Incluye todos los arreglos del registro.
- 23-12-2026: **OBS aprobado para la 0.6.0** (sin IA, en los dos modos). Conexión local obs-websocket (OBS 28+, 127.0.0.1:4455, contraseña).
  El usuario activa el servidor WebSocket en OBS **una sola vez**; GOD'S FAM guarda la contraseña (cifrada con safeStorage de
  Windows) y **se conecta solo** al arrancar y cada vez que OBS se abra (reintento suave cada pocos segundos, sin avisos si OBS está
  cerrado). Funciones: vigilar (directo cortado, fotogramas perdidos, grabación parada, indicador emitiendo/grabando); controlar por
  voz: empezar/parar grabación y emisión (siempre pregunta antes de parar), **cambiar de escena** («cambia a la escena cámara 2»,
  por nombre con parecido) y **transiciones** («pon la transición fundido», «cambia con corte», duración). Apartado en Configuración
  para activarlo, contraseña y prueba de conexión. Carga casi nula (solo eventos).
- 23-12-2026: **Cambio en la biblioteca de canciones (0.6.0, petición del usuario)**: doble clic en una canción ya NO la añade al
  servicio: la **prepara** (Preparado); otro doble clic en esa misma canción ya preparada la **proyecta**. Para añadir al servicio quedan
  el botón «Añadir al servicio», arrastrar y el clic derecho. Cambiar también el texto de ayuda del servicio vacío («…o haz doble clic
  en una canción») y la e2e que lo use.
- 23-12-2026: **Ideas de manejo aprobadas (0.6.0)**: (1) doble clic = preparar / otro doble clic = proyectar también en **Biblia y
  Medios**; (2) **Intro** sobre lo seleccionado = preparar, Intro otra vez = proyectar; (3) **búsqueda por letras** en las listas
  (escribir «sub» salta a «Sublime gracia»). Recientes: solo hacen falta en versículos y ya existen. Descartado: marcar lo ya cantado.
  (La limpieza de la interfaz se está hablando: NO apuntar nada hasta que el usuario la concrete.)
- 23-12-2026: **Interfaz más limpia (0.6.0), concretado por el usuario** comparando con EasyWorship 6:
  1. Barra de arriba: **quitar el botón Blanco** (el resto de la barra se queda como está salvo que diga otra cosa).
  2. **Quitar Negro / Blanco / Limpiar de al lado de «En directo»** (Emergencia se queda).
  3. Textos de ayuda de los paneles vacíos: **opcionales, activados por defecto**, con un interruptor fácil en Ajustes para ocultarlos.
  4. Un solo título por panel: quitar las etiquetas PREVIA / LIVE de las miniaturas y que «Preparado» / «En directo» sean texto
     normal, no pastilla de color.
  5. Barra de estado e «Internet: sí»: iconos pequeños que solo destacan cuando hay un problema.
  6. Aspecto de los paneles (redondeados / «Mac»): **NO tocar**. 7. Biblioteca (Todas / Favoritas): **NO tocar**.
- 23-12-2026: **«Se abre como Electron y no como GOD'S FAM»**: causa = el acceso directo del escritorio (`abrir-gods-fam.ps1`) arranca
  `node_modules\electron\dist\electron.exe .` (modo desarrollo), y el programa no fija `app.setAppUserModelId`, así que Windows lo
  agrupa como «Electron». La versión INSTALADA (GodsFam.exe del instalador) ya es una app propia. Para la 0.6.0: poner
  `app.setAppUserModelId('com.godsfam.app')` (icono y grupo propios en la barra de tareas) y que el acceso directo arranque una copia
  con nombre e icono de GOD'S FAM (o usar la versión instalada + GOD'S FAM UPDATE). **Decisión del usuario: dejarlo como está** (no tocar el acceso directo ni esto).
- 23-12-2026: **Concreción final de SION**:
  - **Botón «silenciar SION»**: en la barra de arriba, junto al logo de SION, y que **destaque y llame la atención** (icono de
    altavoz grande; tachado y en rojo cuando está silenciado). Silenciado = modo silencio (responde solo por escrito).
  - **Recordatorios amables**: **opcionales (apagados por defecto)**; al activarlos sale un pequeño menú que pregunta la hora de
    inicio de cada culto (por día de la semana, p. ej. domingo 11:00, miércoles 19:30) y con cuánta antelación avisar.
  - **NUEVO (no estaba planeado): SION aprende de los arreglos**. Cuando SION detecta un problema (CHECK, alertas) y consigue
    arreglarlo, guarda en su memoria «problema → lo que funcionó» (p. ej. «la cámara se desconecta → volver a abrir la fuente»).
    La próxima vez que vea ese problema propone directamente esa solución («La última vez se arregló así, ¿lo hago?»), sin hacer
    nada delicado sin permiso. Se ven y se borran en la lista «Lo que recuerda». En los dos modos (el clásico usa los arreglos
    guardados tal cual; el avanzado además puede explicarlos).
- 23-12-2026: **ERROR DE LA APP (no del usuario), arreglar en la 0.6.0**: en el editor de canciones (`SongEditor.tsx`, columna
  derecha) las miniaturas de las diapositivas (`.se-thumbs`) quedan aplastadas a una tira de ~20 px y no se ven aunque se baje: la
  vista previa (`.se-preview`, `flex: none`, 16:9 a todo el ancho) se come la altura y `.thumbs` (`flex:1; min-height:0`) se queda
  con lo que sobra. Arreglo: que la vista previa se encoja (altura máxima ~50 % de la columna, o la columna entera con su propio
  desplazamiento y las miniaturas con altura mínima de una fila). Probar con la ventana pequeña y grande.
- 23-12-2026: **CÓMO RETOMAR (para la próxima sesión)**: el usuario NO tiene que volver a pasar el documento maestro ni el prompt de inicio.
  Leer: `CLAUDE.md` → este archivo entero (plan + registro + decisiones) → el maestro en `D:\Descargas\GODS_FAM_Documento_Maestro_Unificado_SION.txt`.
  **Precedencia**: las decisiones del usuario apuntadas en este archivo mandan sobre el maestro cuando lo amplían o cambian (p. ej. el
  maestro dice que OBS no hace falta en la v1 y que solo hay fundido: el usuario aprobó control de OBS con escenas y transiciones de OBS
  para la 0.6.0). Lo que el maestro prohíbe y el usuario no ha cambiado sigue prohibido (p. ej. no recuperar solo una cámara en pleno
  culto: SION avisa y PREGUNTA, también con los arreglos aprendidos; no controlar por voz volumen/pausa de vídeos).
  **Empezar por**: paso 1 del plan de la 0.6.0 = oídos (Whisper) en los dos modos con el interruptor «Oídos mejorados».

### 0.6.0 paso 1 ✅ Oídos mejorados (24-12-2026)
- Whisper (whisper.cpp b5907, ggml-base-q5_1 / small-q5_1 en la RTX) como programa aparte: src/main/sion/ears.ts (SionEars), reglas puras src/shared/sion/ears.ts. Descarga comprobada por huella (~80 MB con base), se carga al decir «Oye …», se cierra a los 5 min, 0 MB apagado.
- **Activados por defecto** (petición del usuario). Sin descargar, siguen los de siempre y el panel avisa. Valen en los dos modos (no es IA).
- El motor guarda el audio de la orden (solo en memoria) y lo manda con el texto de Vosk; el proceso principal lo pasa a Whisper (audio_ctx a medida + pista con los títulos de canciones) y **elige** con pickHeard: Whisper salvo que no se entienda como orden o que Vosk nombre mejor un título real. Fallo o más de 3 s → lo de siempre.
- Prueba real tests/lab/sion-oidos.mjs: 4/4 frases bien (antes «vídeo de hoy» y «ponla pantalla negro»); 0,3–0,5 s por frase en la 940M; 148–277 MB cargado.
- Panel: «Activados: se cargan al decir «Oye …»» en vez de «Apagado» (el usuario creía que se desactivaba).

### 0.6.0 paso 2 ✅ Esfera flotante encima de otros programas (24-12-2026)
- src/main/sion/floatHost.ts (SionFloat): ventana transparente, sin marco, siempre encima (nivel screen-saver), setIgnoreMouseEvents (los clics pasan), focusable:false (no roba el foco a OBS), en la pantalla de GOD'S FAM (zona útil), nunca en la de proyección.
- Página src/renderer/sion-float.html + sion/floatWindow.tsx: la MISMA esfera (SionOrb, nueva prop voice), borde y tinte (SionAura). Preload sion.js reutilizado (solo recibe estado).
- Solo se ve con SION activo y GOD'S FAM sin foco; el foco lo decide el proceso principal (control focus/blur → evento sion:focus + refresh). Con GOD'S FAM delante se ve la de dentro (nunca dos). Escondida no pinta; se destruye al apagar el asistente.
- Canal sion:float (estado + nivel de voz, máx. 15/s y solo con GOD'S FAM detrás).
- Prueba real tests/lab/sion-flotante.mjs: 8/8 (dentro sin flotante; con otra ventana delante aparece, no coge el foco, se esconde al terminar, se cierra al apagar). Captura de pantalla real revisada. Falta: probarlo el usuario con OBS a pantalla completa.
- Petición del usuario (24-12-2026): **más tinte** y **ajustable en los ajustes de SION**. Destello 2,6 s más fuerte; mientras escucha, borde de 3 px + brillo y velo de color abajo más visibles. Ajuste sion.tint (0,3–1,6, por defecto 1; «Suave/Normal/Fuerte») junto al tamaño de la esfera; vale dentro y en la flotante (--au-k en sion.css). El destello de la flotante se repite cuando la ventana ya se ve (antes podía perderse).

### 0.6.0 paso 3 — Voces naturales en los dos modos (24-12-2026)
- Motor: Piper 1.5 (piper-tts 1.9.2, GPL-3.0) como **programa aparte**: Python 3.12.10 portátil (python.org) + paquetes exactos de PyPI (piper_tts, onnxruntime, numpy, protobuf, packaging, flatbuffers, pathvalidate), todos con huella SHA-256 comprobada el 24-12-2026; se instala en %APPDATA%\GodsFam\sion\voces\piper-1.9.2-py3.12.10 con python312._pth limitado a site\ (no usa nada del Python del ordenador). Script propio resources/sion/voz.py (JSON por líneas → WAV base64).
- Voces (huellas iguales a Hugging Face y a las escuchadas en la prueba): SION = Bruno (Dancenteno, Apache-2.0), SHALOM = claude mejorada (HirCoir, Apache-2.0), EDÉN = sharvard speaker 1 v1.0.0 (CC BY 3.0) con tono ×1,09 al reproducir. Créditos en el panel.
- src/shared/sion/voices.ts (lista de archivos), src/main/sion/natural.ts (SionNatural: descarga, arranque bajo prioridad, cierre a los 5 min, 0 MB apagado). sion:speak usa la natural si está disponible; si falla, Windows (nunca mudo). Ajuste sion.natural **activado por defecto** (como los oídos); panel «Voz natural».
- Total a descargar ~280 MB (motor ~76 MB + voces ~204 MB).
- ✅ Prueba real tests/lab/sion-voces.mjs (descarga de verdad 279 MB en 12 s, huellas comprobadas): primera frase 1–5 s (arrancar + cargar la voz), siguientes 0,25–0,45 s en la 940M. Solo se carga la voz del asistente en uso: 210 MB (con las tres eran 521). Apagada: habla Windows y el motor se cierra.

### Para más adelante (petición del usuario, 24-12-2026)
- **Chat con SION**: como el que se probó el 23-12 (BrainPanel, modo avanzado: escribir y que responda). El usuario lo quiere como función propia en un paso posterior; diseñarlo entonces (dónde va, si vale también en clásico, historial). No olvidar.

### 0.6.0 paso 4 ✅ SILENCIAR SION y avisos hablados (24-12-2026)
- Botón **Silenciar** (.tb-sion-mute) junto al logo de SION, visible con el asistente encendido; silenciado = rojo lleno con el altavoz tachado («Silenciado»). Ajuste sion.silent: obedece y contesta por escrito bajo la esfera, sin generar voz.
- Avisos hablados (ajuste sion.alerts, activado por defecto, casilla en el panel junto al volumen): temporizador en sus últimos 10 s, vídeo sin bucle a 10 s del final (vídeos de más de 20 s), cámara en uso desconectada. Reglas puras src/shared/sion/alerts.ts (una vez por marcha/vídeo); señales src/renderer/state/liveWatch.ts (vídeo en directo, cámara perdida desde feeds.ts); vigilancia 1/s en el controlador, esperando a que acabe una orden. Volumen: el mismo de SION (ajustable).
- Prueba real tests/lab/sion-avisos.mjs: aviso del temporizador a los 4,7 s de uno de 14 s; silenciado se ve escrito y 0 peticiones de voz. Falta probar con cámara y vídeo de verdad (vídeo largo y desenchufar la cámara).

### 0.6.0 paso 5 ✅ Interfaz más limpia y manejo (24-12-2026, adelantado a petición del usuario; antes era el paso 10)
- Quitado: «Blanco» de la barra (sigue la tecla W), Negro/Blanco/Limpiar junto a «En directo» (Emergencia se queda), etiquetas PREVIA/LIVE de los monitores, pastillas de color de los títulos en el diseño Mac (ahora texto normal).
- Textos de ayuda opcionales: ajuste ui.hints (activado), casilla #set-hints en Ajustes → General; <html data-nohints> oculta .hint y .hint-box.
- Barra de estado con iconos (texto en la ayuda al pasar el ratón); solo sale texto en rojo si hay problema (base de datos, proyección sin asignar con 2+ pantallas, equipo caliente). Internet = icono Wifi en la barra de título.
- Manejo: src/renderer/utils/prepareThenProject.ts. Canciones, Biblia y Medios: clic/doble clic = preparar, doble clic sobre lo YA preparado = proyectar (armPrepared mira el estado antes del primer clic). Intro = preparar / proyectar. Buscar escribiendo en Canciones y Medios (letras juntas 900 ms, sin acentos). Canciones: flechas arriba/abajo y clic derecho (Proyectar ahora, Añadir al servicio, Editar, Favorita, Eliminar). OJO: con la lista de canciones enfocada, las letras buscan (B/W/L/C no actúan hasta salir de la lista).
- Menú Configuración → «Actualizaciones…». Editor de canciones: la columna derecha baja con su barra y las miniaturas ya no se aplastan.
- Pruebas: 229 unitarias, e2e 39/39, laboratorio tests/lab/interfaz-limpia.mjs 18/18 en la app real.

### 0.6.0 paso 6 ✅ CHECK con SION (24-12-2026)
- Niveles de CHECK: críticos / advertencias / recomendaciones (ya existían: error/warning/tip). Nueva área «Asistente de voz» (CheckArea 'sion'): reglas puras src/shared/sion/check.ts (sionIssues): sin micrófono o micrófono perdido y asistente sin poder escuchar = crítico; cascos no conectados, oídos o cerebro sin descargar o con error = advertencia; voces naturales sin descargar y modo silencio = recomendación; sin ninguna voz posible = crítico. Se revisa en la interfaz (state/check.ts checkSion) solo con el asistente encendido.
- «haz un chequeo» (también «hace/haga un chequeo», «hazme una comprobación», «revisa que todo está bien», «¿está todo listo?»): ejecuta CHECK entero, abre la ventana y resume en voz alta (checkSummary: cuántos graves/avisos y el más importante con su arreglo).
- Laboratorio reutilizable tests/lab/sion-ordenes.mjs: genera cada frase con la voz de Windows y la envía como «pulsar y hablar» del móvil; apunta lo que oyó y respondió. Probado: «haz un chequeo» → «No hay nada grave. Hay 4 avisos. El primero: …».
- Recordatorios amables y «aprende de los arreglos»: siguientes pasos.

### 0.6.0 paso 7 ✅ Recordatorios amables (24-12-2026)
- Ajuste sion.reminders {on (apagado por defecto), lead (minutos de antelación), times [{day 0-6, time HH:MM}]}. En el panel del asistente, casilla «Recordatorios amables antes del culto»; al activarla sale el menú: día + hora por culto (añadir/quitar, máx. 14) y «Avisar N minutos/1 hora antes».
- Reglas puras src/shared/sion/reminders.ts (dueReminder: ventana de 3 min desde hora − antelación, una vez por culto y día; nunca avisa tarde). El controlador lo mira cada 20 s y lo dice con notify (no depende de los avisos hablados). Texto: «Quedan 30 minutos para el culto de las 11:00. Si quiere, diga «haz un chequeo» y lo reviso todo.»
- Probado: 3 unitarias + tests/lab/sion-recordatorio.mjs en la app real (aviso al momento y sin repetirse en 45 s).

### 0.6.0 paso 8 ✅ SION aprende de los arreglos (24-12-2026)
- Problema que sabe vigilar y arreglar hoy: **cámara desconectada** (el único con un arreglo que SION puede hacer él mismo; OBS se añadirá en su paso). Reglas puras src/shared/sion/fixes.ts: lo aprendido se guarda en «Lo que recuerda» como frase normal («Arreglo aprendido: si se desconecta la cámara «X», volver a abrirla.»), se ve y se borra allí.
- Aprende: si la cámara avisada vuelve a dar imagen en menos de 15 min (feedBack en liveWatch, desde feeds.ts), lo apunta una sola vez. La próxima vez: «Se ha desconectado la cámara X. La última vez se arregló volviéndola a abrir. ¿Lo hago?» y solo actúa con «sí» (setPendingQuestion en executor + notify con pregunta).
- Orden nueva «vuelve a abrir la cámara» (también «reconecta/reinicia las cámaras», y lo que oye el reconocedor: «vuelve abrirla cámara»), comprobada antes que «vuelve atrás». Responde si vuelve la imagen o «Sigue sin imagen… revise el cable».
- ARREGLO DE FALLO: antes, si una cámara se desconectaba, volver a ponerla reutilizaba la imagen muerta (negro). Ahora la imagen muerta sale del grupo de flujos y reopenFeeds() (useFeedGeneration en FeedVideo y SlideView) hace que las vistas pidan una nueva; las sanas reutilizan la suya.
- Probado: unitarias (240) + tests/lab/sion-arreglos.mjs 7/7 con la cámara simulada y voz generada; e2e 39/39.

### 0.6.0 paso 9 ✅ Órdenes cómodas (24-12-2026)
- «vuelve atrás» / «pon lo de antes» / «déjalo como estaba»: la pantalla vuelve a lo que había antes del último cambio de contenido o de modo (projection.back(); historial de 20 en projection.ts). «anterior» / «atrás» siguen siendo la diapositiva anterior.
- «deshaz eso» (también lo que oye el reconocedor: «deshacer eso», «de esa eso»; y «anula eso», «no era eso») / «rehaz», «vuelve a hacerlo»: deshace o rehace lo último que hizo SION. src/renderer/sion/history.ts guarda una foto (proyección, fondos, servicio) antes y después de cada orden que cambia algo (máx. 30) y la restaura.
- Favoritos por voz: «guarda este fondo como el de siempre» → ajuste sion.favorites; «pon el fondo de siempre» lo usa antes de buscar por nombre de archivo. «guarda este aviso como ofrenda» lo guarda en la biblioteca de Alertas (y «pon el aviso de la ofrenda» ya lo encontraba por nombre).
- Registro «lo que hizo SION hoy»: localStorage gf.sion.log (empieza de cero cada día, máx. 200); «¿qué has hecho hoy?» resume las tres últimas con la hora. Panel del asistente → «Memoria y registro» (en los dos modos): Lo que recuerda (antes solo en el avanzado), Fondos favoritos y Lo que hizo hoy.
- Probado: 245 unitarias; voz real generada (tests/lab/sion-ordenes.mjs): negro → «deshaz eso» → «rehaz» → «anula eso» → «¿qué has hecho hoy?», todo correcto; e2e 39/39.

### 0.6.0 paso 10 ✅ Preparar el servicio por voz (24-12-2026)
- «prepara el servicio» / «vamos a preparar el culto» / «ayúdame a preparar el servicio de hoy»: SION pregunta qué canciones añadir, después qué cámaras o fuentes (dice cuáles hay; si no hay ninguna, no pregunta) y después qué vídeos o imágenes. Tras añadir, pregunta «¿alguna más?». «no» / «ninguna» pasa al paso siguiente; «déjalo» / «ya lo hago yo» para del todo y no insiste. Si no oye bien dos veces, lo deja (no insiste).
- Reglas puras en src/shared/sion/prepare.ts (parsePrepAnswer: parar / pasar / lista de títulos partida por comas e «y»; el título entero se prueba antes por si lleva «y»). Ejecutor: Pending 'prep' (paso, añadidos), doPrepare; mientras prepara, la frase entera es la respuesta (controller: preparing()), salvo «deshaz eso» y apagar el asistente. Espera la respuesta hasta 60 s.
- Cada respuesta que añade algo se puede deshacer con «deshaz eso» (quita lo último añadido) y rehacer con «rehaz».
- **Arreglo de fondo encontrado al probarlo**: el motor descartaba toda frase de 1–2 palabras que no fuera una orden (para ignorar un «Oye SION» mal oído), así que un título suelto como respuesta («Sublime gracia», «ninguna») nunca llegaba. Ahora, al escuchar la respuesta a una pregunta o tras el botón, no se descarta (engine.ts: cmdAnswer). También: Actions.setService apunta el servicio al momento (antes, deshacer no veía lo recién añadido).
- Prueba de laboratorio corregida: tests/lab/sion-ordenes.mjs contestaba tarde a las preguntas (esperaba a que SION dejara de escuchar).
- Probado con voz generada: preparar → «sublime gracia y renuévame» → «no» → «la cámara principal» → «déjalo» → «deshaz eso» → «rehaz», todo correcto; 249 unitarias; e2e 39/39. Con el reconocedor clásico algún título sale mal oído («renueve dame»): SION dice que no lo encuentra y vuelve a preguntar.

### 0.6.0 paso 11 ✅ OBS (obs-websocket) (24-12-2026)
- Conexión local con OBS 28+ (obs-websocket 5), SOLO 127.0.0.1, con el WebSocket que ya trae Node (sin paquetes nuevos). src/main/obs/link.ts (ObsLink: Hello/Identify con reto y sal, peticiones con id y límite de 5 s, eventos de escenas, transiciones y salidas) y control.ts (contraseña cifrada con safeStorage de Windows; nunca vuelve a la ventana). Reglas puras en src/shared/obs.ts.
- Se conecta solo al arrancar y cada vez que OBS se abre (reintento cada 5 s, sin avisos si está cerrado). Con la contraseña mal no insiste: espera a que la cambien. OJO: el WebSocket de Node, si OBS está cerrado, solo da «error» y nunca «cerrado»; el error cuenta como cierre.
- Vigila: emisión cortada o reconectando, grabación parada, OBS cerrado emitiendo/grabando, fotogramas perdidos (GetStreamStatus cada 10 s solo mientras emite; >5 % y ≥30 en 10 s; máx. un aviso cada 2 min). Las paradas pedidas desde GOD'S FAM no cuentan como corte. Avisos: siempre como aviso en pantalla; SION además lo dice si está encendido con los avisos activados.
- Interfaz: Configuración → OBS (activar, puerto, contraseña, estado e instrucciones para activar el servidor en OBS); indicador en la barra de estado solo con OBS activado (apagado si no conecta; «Emitiendo» / «Grabando» en rojo; clic = Configuración → OBS). Pestañas de Configuración acortadas («Pantallas», «Copias», «Sunday», con el nombre largo al pasar el ratón) y, si aun así no caben, pasan a una segunda línea.
- SION (los dos modos, sin IA): «¿qué escenas hay?», «cambia a la escena cámara 2» (por parecido), «pon la transición fundido de 2 segundos» / «cambia con corte» (fundido = Desvanecer/Fade, corte = Corte/Cut), «empieza a grabar», «para la grabación», «empieza la emisión», «corta el directo». Parar SIEMPRE pregunta antes («¿Paro la emisión de OBS? Los que la ven dejarán de verla.»).
- Pruebas: tests/unit/obs.test.ts (7, contra un OBS falso: servidor WebSocket mínimo escrito en la prueba; contraseña, reconexión, escenas, paradas pedidas, avisos, fotogramas); tests/unit/sion-obs.test.ts (órdenes); laboratorio tests/lab/obs-falso.mjs (OBS falso reutilizable) + tests/lab/sion-ordenes.mjs con voz real: escenas, transición con duración, grabar, parar con «sí», emisión NO parada con «no» — todo correcto; tests/lab/obs-avisos.mjs 8/8 (indicador, Configuración, aviso escrito y hablado de emisión cortada, OBS cerrado). 260 unitarias; e2e 39/39.
- 🔌 Falta: probarlo el usuario con su OBS real (activar el servidor WebSocket una vez y pegar la contraseña).

### 24-12-2026 ✅ Arreglo: el cerebro no se podía descargar («The operation was aborted due to timeout»)
- Causa: fetchVerified (src/main/sion/brain.ts, la usan cerebro, oídos y voces) ponía AbortSignal.timeout(30000) a TODA la descarga; el modelo de 1,8 GB nunca cabía en 30 s. Los oídos y voces podían fallar igual con conexión lenta.
- Ahora: 30 s solo para que el servidor responda; durante la descarga solo se corta si pasa 1 minuto sin recibir nada; hasta 4 intentos y cada reintento SIGUE donde se quedó (Range sobre el .part; si el servidor no lo permite, empieza de cero). La huella SHA-256 se comprueba al final leyendo el archivo entero; un archivo que no cuadra no se reintenta ni se usa.
- Pruebas: tests/unit/sion-descarga.test.ts (corte a mitad y reanudación, descarga lenta que no se corta, servidor sin trozos, huella mal) + descarga REAL del modelo ligero desde Hugging Face con GF_REAL_DOWNLOAD=1: 1 834 426 016 bytes en ~5 min, huella correcta.
- Tamaños (para el usuario): programa instalado ~400 MB (instalador ~140 MB, incluye los oídos clásicos de 38 MB). Opcional, se descarga solo al activarlo: oídos mejorados 80 MB (rápido) o 210 MB (preciso); voz natural 76 MB de motor + ~65–77 MB por voz; cerebro 28 MB de motor + 1,83 GB (ligero) o 2,5 GB (completo). Todo junto con el ligero ≈ 2,7 GB.

### 24-12-2026 ✅ Arreglos tras la prueba del usuario («no me entiende», «Juan 3:16 proyecta 3:1», «qué tal estás y se apaga»)
- Elegir lo oído (src/shared/sion/ears.ts pickHeard): Whisper (modelo base) se equivocaba en números y frases cortas («Juan tres y fíces», «queta queta listos»). Ahora whisper-server responde en verbose_json y se calcula su seguridad (media de la probabilidad de cada palabra, whisperConfidence). Si los dos reconocedores entienden una orden, Whisper solo gana si está seguro (≥ 0,6); en la Biblia gana el que trae el versículo (empate: el de siempre); en conversación, Whisper solo si está seguro.
- «Juan 316» (como escribe Whisper las citas) → 3:16: interpret() parte el número si no cabe como capítulo del libro (tabla CHAPTERS); Salmo 119 sigue siendo el capítulo 119.
- Orden completa al momento (petición del usuario): isCompleteOrder (cita con versículo, siguiente/anterior, pantalla, vídeo, deshacer…). En engine.ts, si lo oído hasta ahora es una orden completa y no cambia en 500 ms (EARLY_MS), se cierra la frase sin esperar al silencio ni juntarla con lo que diga después. Laboratorio tests/lab/sion-directo.mjs (micrófono simulado en tiempo real): «Oye SION, proyecta Juan tres dieciséis, y además quiero decir otra cosa…» → oyó solo «proyecta juan tres dieciséis».
- Conversación: cuando el cerebro contesta sin hacer una orden (converse → chat: true), el micrófono sigue abierto sin «Oye …»; si no contesta, vuelve a esperar en silencio (sin «¿Perdone?»), y una respuesta corta («muy bien») no se descarta como ruido.
- Caché del motor de voz: al abrir se vacía el almacén IndexedDB (la librería Vosk dejaba una copia de 17 MB del modelo en cada arranque: 1 GB en dos días).

### ✅ Pedido por el usuario (24-12-2026), modo avanzado: comentar versículos (hecho: verseRead/verseExplain, con aviso «explicación orientativa»)
- «¿Qué dice Juan 3:16?» → SION lee el versículo (texto de la Biblia instalada) y pregunta «¿Quiere que se lo explique?». Si dice que sí, lo comenta como en una conversación y sigue escuchando la respuesta. Debe hacerlo siempre que se le pregunte por un versículo. Explicación del cerebro local: decir que es una explicación orientativa, sin inventar citas.

### 24-12-2026 ✅ INSIGHT por voz sigue escuchando tras «¿Preparo alguno?»
- Antes se cortaba (insightReply no reabría el micrófono). Ahora devuelve chat: true y el controlador sigue escuchando; insightAnswer (converse.ts) entiende «sí, el segundo», «prepara el tercero», «proyecta la primera», «el de Juan», «el último»; «sí» solo → «¿Cuál?» y sigue escuchando; «no» → «De acuerdo» y termina. Prueba: tests/unit/sion-insight-respuesta.test.ts.
- pickHeard: si el de siempre no entiende una orden, Whisper solo gana si está seguro («bien» frente a «bien proyecta pon tres y seis» al 47 %).

### ✅ Pedido por el usuario (24-12-2026), en este orden tras sus pruebas (los 4 hechos el 24-12)
1. Preparar el servicio por voz SOLO en modo avanzado, con el cerebro entendiendo frases libres, no solo respuestas fijas: «déjame pensar» (espera sin cortar), «pon esta primero» (reordena), cambios de orden, quitar, etc.
2. Fallo: en la pregunta de fuentes/cámaras, al decir «sí» contesta que no encuentra la fuente «sí» (parsePrepAnswer toma «sí» como título). «Sí» debe preguntar cuál.
3. Explicar versículos («¿qué dice Juan 3:16?» → lo lee y pregunta si lo explica).
4. Preguntas sobre SION y el programa («¿quién eres?», «¿para qué sirve este programa?», «¿cómo se hace esto?»): más adelante; ayuda local revisada, sin Internet.

### 24-12-2026 ✅ INSIGHT y CHECK con frases reales del usuario
- insightQuestion acepta restos delante y el singular («dime versó sobre…», «que me digas algún verso de…»); una cita («el versículo de Juan 3:16») no es un tema.
- INSIGHT tolera palabras mal oídas: si no hay ningún tema, cada raíz de 6+ letras se cambia por la más parecida de los temas (contenida con ≤3 letras de diferencia o distancia de edición ≤ 1 cada 4 letras). «repentimiento» → Arrepentimiento; palabras a medias («humil») siguen dando solo sugerencias.
- CHECK: «chequea el ordenador», «haz check del pc», «haz jack el ordenador» (como lo oye Vosk), «revisa el equipo».
- El cerebro ya no puede afirmar una acción sin hacerla («Señor, proyectando versículos…»): se le avisa y repite; si insiste, dice que no ha sabido hacerlo.
- En conversación Whisper necesita seguridad ≥ 0,85 (WHISPER_CHAT_CONF). Prueba: tests/unit/sion-frases-usuario.test.ts.

### 24-12-2026 ✅ Preparar el servicio pensando (modo avanzado; puntos 1 y 2 del pedido)
- «Prepara el servicio» solo en modo avanzado (decisión del usuario); en clásico dice que active el modo avanzado.
- Cada respuesta: primero prepQuick (reglas inequívocas, al momento: «déjame pensar»/«espera» → espera en silencio hasta 2 min sin «¿Perdone?»; «sí» a secas → «¿Cuál?»; «no»; «déjalo»; «¿qué tengo?» → lista real; «¿qué llevamos?» → servicio real). Si no, piensa el cerebro con herramientas PREP_TOOLS (anadir, mover, quitar, pasar, terminar, esperar, preguntar_cual, listar, responder) y fixSteps revisa con las palabras dichas (quita→quitar aunque diga mover; «al principio» → mover; títulos nombrados que solo listó → añadir). Si el cerebro falla, las reglas de siempre.
- Instrucciones fijas en el mensaje de sistema y lo variable en el del usuario (prepUserMessage): el cerebro reutiliza lo leído → 3–6 s por frase en vez de ~17 s (medido con Qwen3 1.7B en el PC de la 940M).
- Arreglo: «sí» ya no se busca como título («no encuentro la fuente sí»).
- Pruebas: tests/unit/sion-preparar-cerebro.test.ts; con GF_BRAIN_URL (llama-server con el modelo) 16 frases libres con el cerebro real: 16/16.

### 24-12-2026 ✅ Borrar y vaciar servicios por voz (pedido del usuario)
- serviceClear («vacía el servicio», «borra/quita todo lo del servicio»): pregunta «¿Vacío el servicio? Tiene N elementos. Se puede deshacer.» y lo deja sin elementos (se puede deshacer por voz).
- serviceDelete («borra el servicio», «borra este servicio», «elimina el servicio del domingo» → busca por nombre): pregunta y lo manda a la papelera (services:remove); si era el abierto, el programa abre otro.
- Probado en directo (tests/lab/sion-directo.mjs ahora admite varias frases y GF_LAB_CHECK): «vacía el servicio» → «ya está vacío»; «borra el servicio» → pregunta → «sí» → borrado y en la papelera.

### 24-12-2026 ✅ Explicar versículos (punto 3 del pedido)
- verseRead («qué dice Juan 3:16», «léeme…», «qué dice Juan 316»): lee el texto de la Biblia abierta (como mucho 6 versículos) y, en modo avanzado, pregunta «¿Quiere que se lo explique?»; en clásico solo lo lee. «Explícame…», «qué significa…» lo leen y lo explican directamente.
- verseExplain: el cerebro lo explica en 3–4 frases sencillas, fiel al texto, sin citar otros versículos ni inventar datos; luego pregunta «¿Quiere que lo proyecte?». Medido con Qwen3 1.7B: ~10 s, explicaciones correctas (Juan 3:16, Romanos 8:28).
- interpret parte «Juan 316» también sin verbo delante.
- Corregido el texto de vaciar el servicio («Tiene {n} elementos»).

### 24-12-2026 ✅ Sí/no al momento y explicar sin releer (prueba del usuario)
- Causa (registro): «sí, vacíalo», «si explica los» no eran «sí» para el intérprete → iban al cerebro, que estaba calentándose (25 s con el mensaje largo) y hacía otra cosa (releía el versículo). Además la pregunta caducaba a los 25 s contados desde el principio de la orden.
- yesNo() (interpret.ts): sí/no aunque lleven más palabras («sí, vacíalo», «vale, hazlo», «vacíalo», «bórralo», «no, déjalo»). Con una pregunta de sí/no pendiente (pendingYesNo), el controlador lo aplica antes del cerebro.
- Repetir la orden preguntada («vacía el servicio» otra vez) = sí.
- La pregunta dura 45 s desde que se termina de decir (touchPending tras hablar).
- explainLast («explícalo», «¿qué significa eso?»): explica el último versículo del que se habló, sin volver a leerlo.
- Probado en directo: «borra el servicio» → «Sí, bórralo» → borrado al momento.

### 24-12-2026 ✅ Segunda prueba del usuario (registro 14:47–14:53)
- «qué dice Juan 3:16» → el reconocedor de siempre oyó «elige Juan 3:16» (no conocía «qué dice») y preguntaba si proyectarlo. Añadidas al vocabulario: qué dice, léeme, explícame, explícalo, significa, vacíalo, bórralo… pickHeard prefiere «qué dice» (verseRead) a «elige» del mismo libro.
- «Explícame Juan 3:16» se quedaba mudo: versículo + explicación > 400 letras y sion:speak lo rechazaba. speaker.ts habla por trozos de frases (speechChunks), preparando el siguiente mientras suena el actual.
- Pasaje largo (> 300 letras, petición del usuario): en modo avanzado el cerebro lo resume en 1–2 frases; en clásico dice solo cómo empieza.
- Whisper atascado repitiendo («qué dice juan 36 qué dice juan 36…», «lo lo») → isRepeating → se usa el de siempre. «quedice» → «que dice». «se explícamelo», «c explícalo» = explícalo / sí.

### 24-12-2026 ✅ Tercera prueba (registro 14:57–14:59)
- La primera frase tardó ~25 s: el cerebro arrancaba al decir «Oye …» y leía sus instrucciones en frío (987 piezas en 23,6 s). Ahora, en modo avanzado, se prepara 4 s después de encender SION, y se cierra tras 20 minutos sin uso (antes 5).
- «qué dice Salmo 23» (sin versículo) pedía un versículo: ahora lee el capítulo entero (readPassage) y, si es largo, lo resume (Salmo 23 resumido en ~10 s) y ofrece explicarlo. Al cerebro se le pasan como mucho 3000 letras.

### 24-12-2026 ✅ «¿Cómo se hace…?» y humor
- src/shared/sion/help.ts: ayuda revisada del programa (25 temas con los nombres reales de botones y menús: Toolbar, TitleBar, LibraryPanel, SongEditor, SettingsDialog). howToQuestion detecta «cómo se…», «cómo puedo…», «dónde está…», «para qué sirve…» ANTES que las órdenes; «para qué sirve este programa» → about. findHelp elige el tema; en modo avanzado el cerebro lo explica con sus palabras solo con esa ayuda (no inventa botones); en clásico se dice la ayuda tal cual.
- Humor (petición del usuario): humorLine(humor, 'help'|'bible') y humorTemp (creatividad 0,3/0,5/0,8; sion:brainChat acepta temperatura). Versículos con «algo más»: humor de verdad sobre la vida diaria, nunca sobre Dios ni el texto (probado con Qwen 1.7B: sale bien). En la ayuda el 1.7B casi no hacía la broma → helpQuip: 12 frases escritas a mano, al azar sin repetir las 5 últimas (sutil: 1 de cada 2; algo más: siempre). El usuario acepta que el humor inventado por el cerebro en la ayuda quede para el PC de la iglesia (cerebro mayor).
- Medido: ayuda con el cerebro 13–26 s en la 940M (lento: mejora con la GPU de la iglesia). cleanSay quita emojis.
- Corregido (prueba del usuario): las respuestas largas se cortaban tras el primer trozo porque playOne llamaba a stopSpeaking(), que cancelaba los trozos pendientes. Ahora solo pausa el audio anterior.
- Usted (prueba del usuario, Filipenses 4:13: «lo que necesites», «tú puede», «¡Y tú también puede!»): fixUsted amplía las correcciones (tú + verbo, subjuntivos -es/-as, te ayuda, tu vida…) y arregla un fallo antiguo: \b de JavaScript no reconoce letras con tilde, así que «tú», «estás», «estés» nunca se corregían (ahora límite de palabra Unicode). USTED_RULE con ejemplos en las instrucciones del cerebro (ayuda y Biblia).

### 24-12-2026 🟡 Cerebro en la tarjeta gráfica (PC de la iglesia)
- Antes: siempre el motor de procesador; en la iglesia (RTX 2060) se elegía el modelo 4B en el procesador → más lento que el 1.7B. Ahora pickProfile marca gpu con tarjeta ≥ 5,5 GB y runtimeFor da BRAIN_RUNTIME_GPU: llama.cpp b13661 Vulkan (30 MB, huella sha256 publicada por ggml-org; CUDA eran 600 MB), carpeta propia b13661-vulkan, arranque con -ngl 99. PC de pruebas (940M) sigue en el procesador.
- ❔ Sin probar con una tarjeta real: lo comprobará el usuario en el PC de la iglesia (el registro dirá «cerebro listo … en la tarjeta gráfica»).

### 24-12-2026 Estado antes de publicar la 0.6.0
- ✅ 291 unitarias, e2e 39/39, laboratorio sion-ordenes arreglado (usaba el puerto 8765 del programa abierto → 401; ahora puerto propio): «pon la pantalla en negro», «cómo se pone un fondo», «qué dice Juan 3:16» correctos por voz.
- 🔌 Falta que lo pruebe el usuario con hardware real: OBS real, móvil real (Sunday y pulsar y hablar), cámara por nombre, cerebro en la RTX 2060 de la iglesia.
- Aplazados por el usuario: CHECK comprueba SION, perfiles completos; humor inventado por el cerebro en la ayuda (PC de la iglesia).
- Siguiente: revisión final y unir jarvis → main para publicar 0.6.0 «SION inteligente» (solo con el OK del usuario).

### 24-12-2026 ✅ Pedidos del usuario para la 0.6.0 (tras su prueba)
- «¿Quién eres?» (y cómo te llamas, preséntate, quién te ha creado, eres una IA…): intención identity con respuesta fija según el asistente (antes el cerebro decía cosas raras). systemPrompt también dice qué hace y que no invente nada más sobre sí.
- Explicaciones: prohibido añadir personas, pueblos o lugares que no estén en el texto (dijo «árabes y paganos» en Hebreos 11:2).
- Ajuste sion.showText (por defecto sí): «Mostrar lo que dice junto a la esfera». Apagado → solo Escuchando…/Pensando…/Haciéndolo…/Respondiendo… (orbText, también en la esfera flotante); errores y modo silencioso siempre con texto.
- CHECK × SION ya existía (sionIssues) pero solo salía lo que fallaba: ahora CheckReport.passed + sección «Comprobado y bien» (sionPassed: micrófono, cascos, oídos, voz, cerebro y si va en la tarjeta).
- Ayuda con el cerebro grande (qwen3-4b, PC de la iglesia): helpSystemPrompt(humor, true) → el cerebro inventa las bromas y no se añade helpQuip. ❔ Sin probar con el 4B.

### 24-12-2026 ✅ Otros cambios de la 0.6.0 (fuera de SION)
- Solo queda el estilo Mac (petición del usuario): AppState pone siempre data-look="mac", sin selector en Ajustes → General, looks.css sin Clásico/Moderno. El esquema sigue aceptando 'clasico'/'moderno' para leer ajustes antiguos.
- Guía rápida del primer arranque: modules/tour/FirstRunTour.tsx (4 pasos: servicio, Preparado, Enviar a directo, Negro; recuadro + tarjeta), ajuste ui.tourDone, Ayuda → Guía rápida para empezar. El asistente de canciones espera a que termine. e2e la recorre entera.

### 24-12-2026 ✅ External Projection (0.6.0, petición del usuario)
- La letra de lo que se proyecta para OBS, vMix, Streamlabs o cualquier programa con fuente «Navegador». Va sola (sigue a la proyección). Sale todo el texto (versículos, canciones, textos) y las alertas; nunca temporizadores, vídeos, imágenes, cámaras ni presentaciones; con Negro/Logo/Limpiar no sale letra (las alertas sí, como en la pantalla).
- Reglas puras: src/shared/external.ts (externalView, allowedMedia, refText, externalUrl, EXTERNAL_PRESETS). Ajustes settings.external (apagada por defecto).
- Servidor propio solo de lectura: src/main/external/server.ts (puerto 8766; «Este ordenador» = 127.0.0.1; «Otro ordenador» = red local, IPs privadas, Host comprobado, clave ?k= en tiempo constante). Sirve external.html, assets, SSE /api/events y /api/media/<id> (solo fondos que se ven). output:update → external.setState.
- Página: src/renderer/external.html + external.tsx (entrada de Vite). Dibujo común con la vista previa: modules/external/ExternalStage.tsx (franja, letra ajustada a 3 líneas, fundido, marco a gusto: borde/líneas, color, grosor, esquinas, separación; «Igual que la proyección» usa SlideView con mediaSrc → servidor).
- Ventana: botón «External» (.tb-external) → modules/external/ExternalDialog.tsx (encender, este/otro ordenador, copiar enlace, puerto, clave, 3 estilos, fondo transparente/color/archivo, transparencia, alto, posición, marco, fuente, tamaño, color, efecto, cita, números, qué sale, vista previa en vivo, pasos para OBS/vMix/Streamlabs/otro).
- Pruebas: tests/unit/external.test.ts (reglas + servidor) y paso e2e (página real capturada con marco). 🔌 Falta probarlo con OBS de verdad.

### 24-12-2026 ✅ Cerebro: si la tarjeta gráfica falla, pasa al procesador
- SionBrain: si el arranque con Vulkan falla o se cierra, gpuFailed() guarda gpu-failed.json y repite en el procesador (mismo modelo); las veces siguientes ya va en el procesador. Con perfil de tarjeta se descarga también el motor de procesador de reserva (no impide arrancar si falta). Apagar durante el arranque no cuenta como fallo (contador gen). Prueba: tests/unit/sion-cerebro-respaldo.test.ts.
- Revisión de código (agente): arreglados enlace sin clave, cancelación vista como fallo de tarjeta, motor de reserva obligatorio, atajos detrás de la guía (data-modal-open), lectores de archivo sin cerrar y cierre colgado del servidor (pipeline + closeAllConnections), campo de puerto.
