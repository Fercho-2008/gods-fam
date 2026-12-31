# GOD'S FAM — instrucciones y memoria del proyecto

Este archivo es la **memoria permanente** del proyecto: léelo entero antes de tocar nada.
Actualízalo al terminar cada tarea importante (estado, decisiones, preferencias nuevas del usuario).

## Qué es
Software de escritorio de proyección y realización audiovisual para iglesias (alternativa propia a EasyWorship),
para la **Iglesia Maranatha**. Nombre: **GOD'S FAM**. Eslogan: *One family. One purpose. One worship.*
Plataforma: **Windows 10/11 x64**. Debe funcionar **100 % sin Internet**.
El usuario escribe en español: responde y escribe toda la interfaz y la documentación en **español**.

## Preferencias del usuario (obligatorias)
- Interfaz **parecida a EasyWorship** (quien venga de EW debe aprenderla rápido), con identidad propia.
- **Fácil de entender**: textos claros, sin jerga técnica en pantalla (p. ej. «pronto» en vez de «F2»).
- Tema **oscuro gris carbón, NO negro puro** (fondo `#1f2228`, paneles `#272b32`).
- **Aspecto sólido de programa de escritorio, NO de web/IA** (21-12-2026): referencia = estructura de EasyWorship 6 en oscuro
  (paneles pegados con juntas finas, esquinas rectas, densidad, pestañas clásicas, iconos grandes en la barra). El usuario
  rechazó tarjetas redondeadas, márgenes entre paneles, mayúsculas espaciadas, puntos de color y textos centrados en recuadros vacíos.
  Detalle en ARCHITECTURE.md §6.
- **Fuente de la interfaz: Arial.**
- **Fuente por defecto de canciones y versículos (lo proyectado): Tahoma** (ajustes `projection.songFont` / `projection.bibleFont`).
- **Logotipo oficial proporcionado por el usuario** (corona de espinas + corazón en blanco sobre rojo `#B30D0C`,
  texto «I'M PART OF GOD'S FAM»), **siempre con borde blanco redondeado**. No inventar otro logo.
  Original: `build/brand/logo-original.webp`; el logo dentro del programa está en `resources/logo.png` (pantalla de inicio) y `src/renderer/assets/`.
- **Icono de la app (23-12-2026, imagen del usuario)**: corazón con corona de espinas en rojo, tipo pegatina con borde blanco
  (original `build/brand/icon-original.webp`). `build/icon.ico` (256–48 px con detalle; 32/24/16 px en rojo liso con borde blanco más grueso),
  `build/icon.png` (1024), `resources/icon.png` (256, icono de las ventanas). Solo cambia el icono, NO el logotipo.
- Trabajar **por fases**; no avanzar si lo anterior no funciona; **no marcar nada como hecho sin probarlo**;
  distinguir: ✅ probada · 🟡 parcial · ⏳ pendiente · 🔌 requiere hardware · 📜 requiere licencia · ❔ no probada.
- No copiar código, recursos ni marca de EasyWorship. No incluir Biblias con copyright sin licencia.
- Al terminar cada fase informar: qué se hizo, qué funciona de verdad, qué falta, qué pruebas, cómo probarlo, qué sigue.
- El prompt maestro completo del usuario está resumido en ROADMAP.md (fases) y ARCHITECTURE.md (técnica).
- **Máster vigente desde el 21-12-2026: `ROADMAP.md`** (fases 0 / 1 / 1.5 / 2 / 3, prioridades, funciones aplazadas) +
  `docs/VERSIONES-Y-ACTUALIZACIONES.md` (versiones, publicación, actualizaciones sin perder datos) + `ARCHITECTURE.md` §8
  (qué preparar ya y riesgos). Todas las decisiones lo respetan salvo cambio expreso del usuario.
  **Aplazados expresamente: subtítulos/traducción en directo** (no preparar nada para ellos).
  **JARVIS (control por voz): el usuario lo pidió el 22-12-2026** como versión aparte: se trabaja en la rama `jarvis` (`main` queda
  intacta y publicable); si sale bien, se une a `main` con un apartado en Configuración para activarlo/desactivarlo, editarlo y personalizarlo
  (desactivado por defecto). En la rama `jarvis` se llama **SION** (asistentes SION/SHALOM/EDÉN): estado, decisiones y
  registro paso a paso en `docs/SION.md` (LEERLO antes de seguir). Ajustes del asistente en un icono propio con el logo, NO en Configuración.
- El usuario quiere que Claude **trabaje solo** y use las skills del proyecto (`.claude/`, ver `.claude/README.md`):
  `gods-fam-project` (normas), `gods-fam-qa` (pruebas), `gods-fam-review` (revisión), `frontend-design` y `/feature-dev` (oficiales).

## Hardware de la iglesia
i7-6700K, 16 GB RAM, GeForce 940M (modesta: nada de efectos pesados). Cámaras previstas: Canon EOS 250D, XA40, XA60
(se ven solo vía capturadora HDMI→USB/UVC o EOS Webcam Utility; no prometer captura directa).

## Decisiones técnicas clave (ver ARCHITECTURE.md)
- Electron 45 (Node 24 dentro) · React 19 · TypeScript 7 (sin `baseUrl`; rutas con `./`) · electron-vite 6 / Vite 8.
- **SQLite vía `node:sqlite` integrado** (sin módulos nativos → compila para Windows desde Linux). Todo acceso en `src/database/db.ts`.
  FTS5 con `remove_diacritics 2`. Migraciones en `src/database/migrations.ts` (nunca editar una publicada).
- IPC: lista cerrada en `src/shared/channels.ts`, esquemas zod en `src/shared/ipc.ts`, manejadores en `src/main/ipc/register.ts`,
  respuesta `{ok,data}|{ok,error}`; renderer usa `api()` de `src/renderer/api.ts`.
- Datos en `%APPDATA%\GodsFam\` (sin apóstrofo). `GODSFAM_DATA_DIR` lo sobrescribe (tests).
- Versión incrustada al compilar (`__APP_VERSION__` → `src/main/version.ts`), no `app.getVersion()`.
- Offline: `src/main/security.ts` bloquea http(s) desde ventanas; `disable-background-networking`, `disable-component-update`
  y corrector ortográfico desactivado (antes Chromium contactaba `redirector.gvt1.com`).
- react-resizable-panels v4: API `Group`/`Panel`/`Separator`, `useDefaultLayout({id, storage})`, tamaños en string = %.

## Comandos
```
npm run dev | npm test | npm run typecheck | npm run build
xvfb-run -a -s "-screen 0 1920x1080x24" node tests/e2e/smoke.mjs     # e2e real (GF_SHOTS=dir para capturas)
npm run dist:zip                                                       # Windows portable (funciona en Linux)
npx electron-builder --win --x64                                       # instalador NSIS: hacerlo en Windows/CI (Wine falla aquí)
```
CI: `.github/workflows/windows.yml` compila y prueba en Windows real en GitHub Actions y deja el instalador como artefacto.

## Estado (actualizar siempre)
- ✅ **0.9.4** (31-12-2026, desde la sesión de GOD'S FAM SION, rama `sion-puente` unida a `main`): `POST /api/ask {id,text}` en el
  control remoto (server.ts) → ventana `remote:ask` → `sion.runRemoteText` (interpret+execute, sin voz ni cerebro, NO necesita
  `sion.enabled`) → `remote:askReply` → `{ok, say}`. Lo usa la app aparte S.I.O.N. (repo gods-fam-sion, `src/main/godsfam.ts`).
- ✅ **0.9.3** (28-12-2026, arreglos de la Biblia tras probar la 0.9.2 en el PC del usuario): número del versículo también con uno
  por diapositiva (SlideView), teclear un libro fuera del cuadro conserva las tres casillas (`typeKeyRef` en BibleLibrary) y el clic
  selecciona la casilla en el fotograma siguiente. OJO pruebas: con la app del usuario abierta, lanzar Electron con `--user-data-dir`
  (si no, el bloqueo de instancia única cierra la prueba y enfoca su ventana). Prueba de clic real: scratchpad `lab\clic-real.mjs`.
- ✅ **0.9.2** (28-12-2026, unida a `main`, etiqueta v0.9.2; borrador lo publica el usuario; el usuario eligió 0.9.2 y NO 1.0.0:
  la 1.0.0 llega tras cultos reales con proyector y restaurar copias desde la app): cuadro de la cita de tres casillas
  (`refKey`/`refFields` en bibleRef.ts), pestaña Biblia en Configuración (`projection.bibleNumbers`), formato de las canciones
  (`src/shared/format.ts`, `modules/songs/FormatTools.tsx`, migración v18 `songs.format`), `songs.showCredits` (false).
- ✅ **0.9.1 «Kairós»** (27-12-2026, unida a `main`, etiqueta v0.9.1; borrador lo publica el usuario): Kairós (proyectar a
  una hora / dentro de un tiempo; `src/shared/kairos.ts`, `state/kairos.ts`, `modules/kairos/`), selectores con miniaturas
  fijas (`components/ThumbSelect.tsx`), carpetas anidadas en todas las bibliotecas (migración v17,
  `components/LibFolders.tsx`), ordenar, «Guardar una copia» y versículos reales de «Entre líneas» (`shop:verses`,
  `BiblesRepo.wordContexts`). MEDIA rev 10 con «Entre líneas». Detalle en TODO.md.
- 🟡 **GOD'S FAM MEDIA** (26-12-2026, rama jarvis): galería en ventana propia que se actualiza por Internet sin publicar
  el programa (paquete firmado, Release fija `media`). Base hecha y probada; faltan temporizadores, vídeos y más diseños.
  Todo en **`docs/MEDIA.md`** (leerlo antes de seguir). Decisiones del usuario en la memoria «gods-fam-media».
- ✅ **0.7.0 «Más ligero» (26-12-2026, unida a `main`, etiqueta v0.7.0; borrador lo publica el usuario)**: copias pequeñas de imágenes (gfmedia://<id>/t y /p/<n>/t, `imageThumb` en mediaProtocol.ts, carpeta thumbs) + lista del usuario tras probar 0.6.0: línea de tiempo en vídeos (Preparado y
  En directo, `videoSeek`/`VideoControl.at`) y barra en temporizadores (`timerSet`); fundido que espera a que el fondo nuevo
  tenga imagen (`Fade` + `data-loading` en `components/loadable.tsx`); miniaturas de vídeo = fotograma fijo (`videoStill`,
  gfmedia con CORS); doble clic proyecta al momento (`utils/prepareThenProject.ts`); External «igual» sin fondo
  (`external.mirrorBg`); ocultar avisos de Check (`check.hidden`, claves `checkItemKey`/`alertHideKey`); corrector
  (`refInputOk`/`fixBook` en bibleRef.ts, `songs:spelling` + SpellBar en SongEditor); arrastrar archivos del explorador
  (`media:addPaths`, `window.gf.pathFor`). Medidas antes/después en CHANGELOG [Sin publicar] (banco en el scratchpad:
  abre la app con datos temporales, fondo de vídeo 1080p, `app.getAppMetrics` + contadores GPU Engine por pid).
  Falta: que el usuario lo pruebe y dé el OK para unir a `main` y publicar.
- ✅ **0.6.0 «SION inteligente»** (24-12-2026, unida a `main`; borrador en Releases, lo publica el usuario). External Projection (docs/SION-IA.md, src/shared/external.ts, src/main/external/server.ts), guía rápida (modules/tour), solo estilo Mac, respaldo CPU del cerebro. Antes (rama `jarvis`): SION con IA local (cerebro llama.cpp + Qwen3, oídos Whisper, voz natural), explicar versículos, ayuda «¿cómo se hace…?» (src/shared/sion/help.ts), humor, preparar/borrar servicios por voz, cerebro en la tarjeta gráfica (Vulkan) con tarjeta potente. Estado y pendientes en `docs/SION-IA.md`. Falta: pruebas del usuario con hardware real y su OK para unir a `main` y publicar.
- ✅ **0.5.0** (23-12-2026): GOD'S FAM MOTION (docs/MOTION.md, migración v14 `songs.motion`), modo ligero (`ui.light`), menos RAM
  al arrancar (devicechange solo con SION, diálogos con React.lazy), fuentes por voz y pulsar-y-hablar en directo del móvil
  (docs/SION.md). Pendiente del usuario: probar MOTION en el proyector real; CHECK de SION y perfiles (aplazados por él).
- ✅ **0.4.0** (22-12-2026): SION unido a `main` (apagado por defecto). Modelo de voz: lo preparan los workflows y
  `abrir-gods-fam.ps1` (`node scripts/sion-modelo.mjs`). El usuario actualiza él mismo su app del escritorio (no abrir su acceso
  directo ni tocar la carpeta `gods-fam`) y publica él el borrador de la versión en Releases.
**Versión 0.3.0 (22-12-2026: diapositiva de texto, plantillas, deshacer, papelera, exportar/importar, emergencia, ensayo, perfiles, buscar en todo) — Fase 1 (núcleo funcional) muy avanzada: proyección, Biblia y editor hechos (ver PUNTO DE CONTINUACIÓN).**
- ✅ 157 pruebas unitarias · ✅ 39 pasos e2e sobre Electron real (22-12-2026, esquema v13).
- ✅ **0.3.0** (22-12-2026, petición «haz lo que queda del punto 1 y 2, más fluido y publica»): migración v13 (templates, trash,
  songs.template_id). Plantillas: TemplatesRepo (ConfigItemsRepo), applyTemplate/textPresentation en slides.ts, TextLook.color/upper
  (SlideView: color y uppercase solo en style song), modules/templates/* (TemplatesDialog, TextSlideDialog; estado en state/templates.ts).
  Deshacer: state/undo.ts (instantáneas de la lista; AppState.setService(s, replaying) las registra; services:setItems conserva ids).
  Ctrl+Z/Y en campos de texto NO pasan al servicio (useShortcuts). Papelera: TrashRepo (copia JSON de las filas; restaura solo columnas
  existentes), songs:remove/services:remove van a la papelera, purgeOld 60 días al arrancar. src/main/transfer.ts (.gfservicio,
  importar canciones .txt; sin Electron para poder probarlo). Emergencia: projection.panic/emergencyMessage, F9/Mayús+F9, EmergencyButton
  (.sos) en OutputPanels, output:restart, OutputManager.restart + render-process-gone/unresponsive, Guard en output.tsx. Ensayo:
  projection.setRehearsal (no envía a output:update; al salir restaura OUT_KEYS). Perfiles: ajuste displayProfiles. Buscar en todo:
  modules/search/UniversalSearch.tsx (Ctrl+Espacio, dialog 'search'). Fluidez: NO usar useProjection en hooks de Shell (usar
  subscribeProjection), content-visibility en .vr y filas de diapositivas, sin backdrop-filter. OJO: una línea que solo dice «Coro»
  en la letra cuenta como etiqueta de sección.
- ✅ 22-12-2026: CI de Windows en verde otra vez (fallaba desde la e2e de cámaras: la pantalla del runner es 4:3). La e2e y release.yml
  escriben ::error/::notice (se ven en el resumen sin iniciar sesión). Secreto GF_UPDATE_KEY creado por el usuario; Publicar versión #3
  terminó bien (borrador v0.3.0 en Releases, lo publica el usuario). Cámara negra del usuario = la propia cámara daba negro (brillo 0
  sin el programa): tecla/tapa de privacidad o controlador, no GOD'S FAM.
- ✅ **Alertas, Reloj y Presentaciones** (22-12-2026, el usuario eligió: PowerPoint+PDF, reloj de esquina, alertas que pasan o fijas):
  capa encima de lo proyectado `components/OverlayLayer.tsx` (+overlay.css) dentro del lienzo de SlideView (props `alert`, `clock`;
  solo transform/opacidad). Reglas puras `src/shared/overlay.ts` (clockText, alertDurationMs: la duración se calcula sin medir,
  igual en ventana principal y proyección). Estado en projection.ts (`showAlert` con fin automático, `clearAlert`, `setClock`) →
  OutputState.alert/clock. Pestaña `modules/alerts/AlertsLibrary.tsx`, botones de la barra `modules/alerts/ToolbarOverlays.tsx`
  (clase `.ovpick`, NO `.bgpick`: las e2e usan `.bgpick` para el botón Fondo). Ajuste `clock`. Migración v12 `alerts` (ConfigItemsRepo)
  y `presentations`. Importación en `src/main/presentations.ts`: PowerShell con -EncodedCommand y rutas por variables de entorno;
  PowerPoint por COM (Slide.Export 1920 px, salta ocultas), PDF con Windows.Data.Pdf (WinRT; exige rutas con «\»). Imágenes en
  `%APPDATA%\GodsFam\presentations\<id>\001.png`, servidas por `gfmedia://<id>/p/<n>` (mediaProtocol comprueba id y número).
  Slide.pres, `presentationSlides`, servicio kind `presentation`. OJO PowerShell: en here-strings "@ … @" se comen los `${…}`.
- ✅ GOD'S FAM CHECK (22-12-2026): reglas puras en src/shared/check.ts (lyricsIssues, spellingIssues+buildVocab,
  AlertTracker), proceso principal src/main/check/runCheck.ts (solo lee) + vocab.ts (vocabulario de las Biblias en un
  worker con su propia conexión de solo lectura), interfaz state/check.ts (prueba real de vídeos y cámaras), modules/check/CheckDialog.tsx,
  components/SideAlerts.tsx, indicador en la barra de estado. Vigilancia src/main/monitor.ts: CPU por os.cpus, GPU por
  typeperf (contadores GPU Engine, valen en Windows en español), temperatura GPU por nvidia-smi (0 °C = no disponible: la 940M
  da 0), placa por WMI MSAcpi_ThermalZoneTemperature. Ajustes check.* y assistant.songsOnStartup. Canales check:run,
  monitor:get, perf:report (la proyección informa de fotogramas perdidos), evento monitor:update.
- ✅ **GOD'S FAM INSIGHT** (22-12-2026, spec del usuario): búsqueda temática bíblica local, sin IA ni red. Botón «INSIGHT»
  (.bible-insight, destello dorado) en la barra de la Biblia → panel lateral modules/bible/InsightPanel.tsx + insight.css
  dentro de .bible-area. Base revisada src/shared/insight/topics.ts (paquete «base» rev. 1: 38 temas, 301 pasajes, 156 relaciones,
  relaciones eq/rel/sub; cada pasaje [cita, nivel 1-3, tipo e/r/o/p/a, explicación]; NUNCA texto bíblico), books.ts
  (66 libros, parseInsightRef), engine.ts (raíces sin acentos, alias fuertes / claves débiles, el tema más concreto manda,
  temas relacionados solo con sus pasajes nivel 1 y menos peso; la etiqueta nunca supera el nivel revisado ni «Relacionado»
  si es indirecto). Texto por bibles:passage; añadir = mismo elemento bible del servicio, sin duplicados.
  Pruebas: tests/unit/insight.test.ts (10 búsquedas del usuario + coherencia; con GF_GFB_DIR comprueba todas las citas
  en las 8 Biblias reales: todas existen y la numeración coincide; DHH solo omite versículos de variantes textuales).
  Ampliar = añadir otro paquete a INSIGHT_PACKS.
- ✅ **GOD'S FAM UPDATE** (22-12-2026, spec del usuario): actualizador PROPIO con firma Ed25519 (no electron-updater: sin
  certificado no comprueba autenticidad). src/shared/update.ts (semver, canales, UpdateManifestSchema, pickUpdate, hostAllowed),
  src/main/update/updater.ts (Updater: check/download con Range/install/rollback/historial/boot), system.ts (installKind,
  launchInstaller --updated /S --force-run, restoreDatabase), keys.ts (claves PÚBLICAS). Clave PRIVADA fuera del repo:
  C:\Users\82sev\Desktop\APP\claves-gods-fam (el usuario debe ponerla en el secreto GF_UPDATE_KEY). Datos en %APPDATA%\GodsFam\updates
  (history.json, pending.json, boot.json, download/, installers/ = los 2 últimos). Migración v11 schema_history. Publicar:
  tag vX.Y.Z → .github/workflows/release.yml (borrador) → scripts/publicar-version.mjs firma. build/installer.nsh pregunta al
  desinstalar. GODSFAM_UPDATE_FEED=http://127.0.0.1:N/releases solo pruebas (e2e lo usa). Paquete con Biblias para otro PC:
  scripts/paquete-iglesia.ps1 (ZIP fuera del repo, NUNCA subirlo). Detalle: docs/VERSIONES-Y-ACTUALIZACIONES.md.
- ✅ **Sunday rediseñado (22-12-2026, petición del usuario: «debería salir un QR y escanearlo, no una pantalla aparte»)**:
  el botón .tb-sunday abre SundayDialog (modules/settings/RemoteSettings.tsx; enciende el servidor al abrir). Eliminado
  SundayDesk y el modo ui.mode (el ajuste sigue en el esquema pero no se usa). Diseño del móvil: ajuste remote.layout
  (RemoteLayout en shared/remote.ts, LAYOUT_PRESETS, layoutFor), canal remote:layout, el servidor lo envía en «me» y
  rechaza (403) lo quitado. SundayView recibe show y usa consultas de contenedor (.sd-wrap, @container sd) para que la
  vista previa (.sun-phone, zoom 0.65) se vea como en el móvil.
- 🟡 **GOD'S FAM SUNDAY** (22-12-2026, el usuario adelantó «Remote» con este nombre; spec completa pegada en la conversación):
  modo sencillo + control remoto desde el navegador del móvil por red local, sin app ni Internet. Plan en 6 pasos:
  1 ✅ Modo Sunday en el ordenador · 2 ✅ servidor local · 3 ✅ web responsive · 4 ✅ sincronización · 5 ✅ PIN, sesiones
  y permisos · 6 🟡 pruebas (automáticas hechas; falta corte real de Wi-Fi con móvil de verdad).
  Servidor: src/main/remote/server.ts (node:http, 0.0.0.0, solo IPs privadas, Host = IP propia, Origin en POST, PIN en tiempo
  constante, bloqueo 5 fallos → 1 min creciente, cookie HttpOnly SameSite=Strict 12 h, id por orden, SSE con ping 15 s,
  solo sirve remote.html + assets/) y control.ts (ajustes remote.enabled/port 8765/pin). Página: src/renderer/remote.html +
  remote.tsx + remote.css (entrada propia de Vite, reutiliza SundayView). Puente: state/remote.ts (useRemoteBridge en App:
  envía la foto ≤10/s solo con el servidor encendido; ejecuta remote:action con runSundayAction). Ajustes: modules/settings/
  RemoteSettings.tsx (QR con qrcode-generator 2.0.4, MIT, sin dependencias, revisado). Pruebas: tests/unit/remote.test.ts + e2e. Diseño: UN solo motor (la ventana principal);
  el remoto solo envía órdenes de la lista cerrada SundayActionSchema (src/shared/sunday.ts) y recibe la foto SundayState.
  Hecho: ajuste ui.mode produccion/sunday (selector .mode-switch en la barra de título), state/sunday.ts
  (buildSundayState, unSundayAction), modules/sunday/SundayView.tsx (presentación pura, sin Electron: la reutilizará la web),
  SundayDesk.tsx (monitores reales), sunday.css (colores propios, responsive ≤900 px), state/useServicePreview.ts
  (cargar en Preparado sacado del panel para que funcione en ambos modos), liveItemId en projection.ts.
  Plan técnico acordado: servidor 
ode:http en el proceso principal, apagado por defecto, eventos SSE + POST, PIN de 6 cifras,
  ficha por dispositivo, solo IPs privadas, comprobar Host/Origin, límite de intentos, id por orden contra duplicados.
  QR: librería pequeña (revisar procedencia antes de instalar). OJO: no usar la clase .sunday fuera de la pantalla Sunday.
- ✅ Estilo Mac = diseño por defecto (22-12-2026, petición del usuario): ui.look default 'mac' + ui.lookV=2; SettingsRepo.get pasa a
  'mac' una vez los ajustes sin lookV. Logo propio: projection.logoId → DefaultBackgrounds.logo (también en OutputStateSchema),
  projection.setLogo (Preparado y pantalla a la vez), SlideView .sv-logo-img; menú «Usar como logo» solo en imágenes (backgroundMenu).
- ✅ Arrastrar al servicio (22-12-2026): src/renderer/utils/serviceDrag.ts (tipo propio application/x-godsfam-service-item con el
  ServiceItemInput en JSON); ServicePanel lo inserta en la posición con services:addItem(id, input, índice). Fuentes: SongsLibrary,
  BibleLibrary (.vr, arrastra la selección si el versículo está dentro), InsightPanel (.in-res), MediaLibrary (solo Medios, no Fondos),
  FeedsLibrary, TimersLibrary. Botón Sunday = .tb-sunday en Toolbar (components/SundayIcon.tsx); en Sunday, .sd-back vuelve a
  Producción (ya no hay selector en la barra de título). Estilo Mac 2 al final de looks.css (casillas = interruptores con :where).
- ✅ Diseños del programa (22-12-2026, petición del usuario: probar algo más moderno sin perder el clásico): ajuste
  ui.look clasico/moderno/mac → <html data-look> (AppState) + src/renderer/styles/looks.css. El clásico es global.css sin tocar.
  OJO: las reglas generales de button/input en looks.css van con :where() (especificidad baja) para no pisar botones con clase.
- ✅ Asistente de canciones modules/services/SongsAssistant.tsx: una vez por sesión (sessionStorage = app:info.startedAt,
  porque Electron conserva sessionStorage entre arranques), no aparece si hay algo en directo.
- ✅ Temporizadores (22-12-2026): migración v10 timers, ConfigItemsRepo (base de feeds y timers), src/shared/timer.ts (timerValue),
  components/TimerView.tsx (SVG 1920×1080, un único tick por segundo, solo transiciones CSS), modules/timers/*, Slide.timer,
  OutputState.timer (TimerRun; controles timerPlayPause/Restart/Add en projection.ts), fondo projection.timerBackgroundId
  o TimerConfig.bg (color liso). Icono de la barra de título = assets/app-icon-64.png.
- ▶ Sesión del 22-12-2026 cerrada a petición del usuario («luego seguimos por donde lo dejamos»). Último hecho: pantalla de inicio,
  ventana mínima 640×400, transición a cámara sin negro. Pendiente que el usuario lo pruebe con OBS / capturadora reales.
  Siguiente: lo que pida el usuario; si no, revisar lista de mayúsculas automáticas, copias R3–R5, Temporizadores (cuando él lo diga).
- ✅ Interfaz principal (menús, barra de herramientas, Servicio/Preparado/En directo/Biblioteca, barra de estado),
  canciones (CRUD, búsqueda, favoritas, notas privadas), servicios (añadir, arrastrar, duplicar, quitar, abrir anteriores),
  configuración (pantallas, copias, fuentes Tahoma), copias de seguridad, modo offline.
- 🟡 Windows: **ZIP portable** `release/0.1.0/GodsFam-0.1.0-x64-portable.zip` (159 MB, `npm run dist:zip`) generado y revisado.
  Instalador NSIS **no se puede generar en este servidor**: Wine (64 y 32 bits) se cae (`Segmentation fault`) y deja
  un .exe falso de 317 KB → NO entregarlo. El instalador se hará en Windows real con `.github/workflows/windows.yml`.
- ❔ Nada probado aún en un Windows real. 🔌 Segunda pantalla real sin probar.
- Código en GitHub: **https://github.com/Fercho-2008/gods-fam** (rama `main`, PÚBLICO por decisión del usuario). Subir directo a `main`, sin pull requests.
  Al ser público: nunca subir Biblias .ewb, datos personales ni ZIPs.

- ✅ 21-12-2026: rediseño visual de la Fase 0 con la skill `frontend-design`: estilo de escritorio sólido (ver ARCHITECTURE.md §6).
  Fuente comprobada con Chromium (CSS.getPlatformFontsForNode): Arial real en toda la interfaz.
  Probado en el Windows del usuario: typecheck, 33 unitarias, build y 13 e2e en verde; capturas revisadas.
- Con el máster nuevo, lo que antes se llamaba «Fase 2 — Proyección» es ahora la **Fase 1 — Núcleo funcional** (ver ROADMAP.md §4).
- PC Windows del usuario (`C:\Users\82sev\Desktop\APP\gods-fam`): Node en `C:\Users\82sev\tools\node-v22.23.5-win-x64`,
  Git portátil oficial (MinGit 2.56.1) en `C:\Users\82sev\tools\mingit\cmd` (no está en el PATH: anteponerlo),
  `http.sslBackend=schannel` en la config global. Allí `npm run typecheck` y `npm test` pasan (33 ✅, 1 saltada sin `GF_EWB_DIR`).

## Siguiente
1. Probar en la iglesia con dos pantallas reales (🔌) y con las 8 Biblias reales en la interfaz; recoger opiniones del usuario.
2. Resto de Fase 1: R3–R5 de copias (`schema_history`, restaurar desde la app, aviso de BD más nueva), orden de estrofas/repeticiones,
   fondos y plantillas básicas, instalador probado en Windows real.
3. Pendiente de decisión del usuario: repositorio público/privado (afecta a las actualizaciones) y firma de código.
4. Confirmar con el usuario qué significa «un estilo en específico» para las Biblias (interpretación actual: .ewb importado + estilo visual fijo).

## ▶ PUNTO DE CONTINUACIÓN (leer primero)
**23-12-2026: proyecto «SION inteligente» (modo avanzado con IA local) en marcha en la rama `jarvis`.** Decisiones del usuario,
reglas de recursos (apagado = 0 MB; convive con OBS y Chrome en la iglesia) y plan en **`docs/SION-IA.md`**: leerlo antes de seguir
y apuntar allí cada avance. Empieza tras el reinicio del plan semanal (24-12-2026, 02:00).

**Sesión del 22-12-2026 cerrada por el usuario. Para el 23-12-2026 pidió, en este orden:**
1. **GOD'S FAM CHECK comprueba a SION** (motor de voz, modelo presente, micrófono elegido, voz de Windows, etc.).
2. **Perfiles «como en EasyWorship»**: cambiar entre diferentes perfiles. Ya existe `displayProfiles` (perfiles de pantalla);
   preguntarle si se refiere a perfiles de usuario completos (ajustes/bibliotecas por persona) antes de diseñarlo.
3. **GOD'S FAM MOTION** (animaciones tipográficas por fragmento en las canciones): especificación completa en `docs/MOTION.md`.
   Empezar por la inspección obligatoria y enseñarle el diseño antes de programar.
Estado al cerrar: 0.4.0 en `main` (= `jarvis`), borrador de Releases creado (lo publica el usuario). Cada `npm run build`
prepara el modelo de voz (`prebuild` con `--opcional`). Pendiente que el usuario confirme que SION carga en su app del escritorio.

Pedido original: «vamos con las biblias… solo funcionen con un estilo en especifico… no puedo crear bien las canciones y dividirlas
por diapositivas. y arregla para que se pueda proyectar en otra pantalla». **Hecho el 21-12-2026** (38 unitarias ✅, 15 e2e ✅, build ✅):
- Copias: R1 (las `pre-migracion-*` nunca se borran, `isProtected`) y R2 (`verifyBackup`: quick_check en solo lectura) en `src/database/backup.ts`.
- `src/shared/autofit.ts` (`fitFontSize`, búsqueda binaria; `STAGE` 1920 px; `FONT_LIMITS`) + `components/SlideView.tsx` (+ `slideview.css`):
  lienzo escalado con ResizeObserver, estilos fijos canción/Biblia, modos negro/blanco/logo/limpiar, `fill` para la ventana de proyección.
- `output.tsx` usa SlideView. `state/loaders.ts` convierte canción / pasaje / elemento del servicio en `Presentation`.
- `OutputPanels.tsx`: Preparado y En directo con miniaturas; `Toolbar.tsx` con Logo/Negro/Blanco/Limpiar/Proyectar activos; atajos en `App.tsx`
  (→ ↓ Espacio AvPág, ← ↑ RePág, Intro, B, W, L, C, F5) y en la ayuda. `initProjection()` en `Shell`.
- `modules/bible/BibleLibrary.tsx`: traducción, importar/quitar, ir a referencia o buscar (Intro), libros/capítulos/versículos, Mayús+clic rango,
  doble clic proyecta, recientes/favoritos, «Añadir al servicio» (kind 'bible', data `{bibleId, book, chapter, from, to}`), «Proyectar ahora».
- `modules/songs/SongEditor.tsx` sustituye a SongDialog (borrado). Biblioteca de canciones sin panel de detalle: clic = Preparado.
- e2e nuevas: editor, proyección (2.ª ventana, flechas, negro), Biblia sintética (`writeFakeEwb` importado desde el .mjs; Node la ejecuta quitando tipos).
- Acceso directo del escritorio `GOD'S FAM.lnk` → `scripts/abrir-gods-fam.ps1` (git pull --ff-only si no hay cambios locales, npm install si
  cambió el lock, build si cambió el commit, abre `electron.exe .`). Así el usuario siempre abre la última versión subida.
- **Biblias en formato propio .gfb** (`src/database/bible/gfb.ts`: AES-256-GCM + gzip, clave dentro del programa; `loadBible.ts` abre .gfb/.ewb
  moderno/.ewb antiguo `ewb2009.ts`). Al arrancar, `src/main/bibles.ts` instala los .gfb de `%APPDATA%\GodsFam\bibles` y los mueve a `instaladas`.
  Conversor: `npm run biblias:convertir -- <origen> <destino> [--instalar]`. Las 8 del usuario convertidas en `C:\Users\82sev\Desktop\APP\Biblias GOD'S FAM`
  (originales extraídas en `C:\Users\82sev\Desktop\APP\_biblias-ew8-originales`). NUNCA subir .ewb ni .gfb (repo público, la clave está en el código).
  El usuario NO quiere que la app mencione «EasyWorship» en ningún texto visible.
- Proyección: siempre pantalla completa sin bordes; con una sola pantalla Esc cierra (como EasyWorship 8, petición del usuario).
- ✅ Botón «Fondo» + biblioteca de medios (migración v3 `media`, `MediaRepo`, protocolo `gfmedia://<id>` en `src/main/mediaProtocol.ts`,
  `state/media.ts`, `modules/media/*`). Ajuste `projection.backgroundId`. Vídeo solo se reproduce en proyección y monitor En directo (`motion`).
- ✅ Transiciones (petición «muy importante» del usuario): `Fade` en `SlideView` (capas de fondo y de contenido por separado, solo opacidad),
  ajuste `projection.transitionMs` (500 por defecto) en Ajustes → General. Se aplican en la ventana de proyección y en En directo.
- ✅ Mayúsculas automáticas en el editor de canciones (`src/shared/autocaps.ts`, ajustes `songs.autoCaps/capsExtra/capsOff`,
  pestaña Ajustes → Canciones). Lista inicial enseñada al usuario; pendiente su revisión (Señor/Padre/Rey tienen doble sentido).
- ✅ Fondos por tipo/canción/diapositiva (petición del usuario «como en EasyWorship 8»): ajustes `projection.songBackgroundId` /
  `bibleBackgroundId` (sustituyen a `backgroundId`), columna `songs.backgrounds` JSON `{song, slides:{índice:mediaId}}` (migración v4),
  `remapSlideBackgrounds` mantiene el fondo con su diapositiva al editar la letra. SlideView resuelve diapositiva → canción → por defecto.
- ✅ «Enviar a directo» en el centro de la barra (`.tb-golive`); quitado del panel Preparado.
- ▶ SIGUIENTE (pedido del usuario, 21-12-2026), en este orden:
  1. ✅ Cuadro de cita LIBRO CAPÍTULO:VERSÍCULO (`src/shared/bibleRef.ts`): autocompleta el libro, Espacio/→ pasan de libro a capítulo
     y de capítulo a versículo, Intro proyecta directamente (`goRef` en BibleLibrary). Palabras sueltas siguen buscando.
  1b. ✅ Pestañas de traducciones (orden en `bible.order`, arrastrar), abre en Génesis 1:1, `completeRef` al pulsar Intro (último cap:vers por libro
     en localStorage `gf.bible.lastRefs`), proyectar al abrir (`outputs.openOnStartup`, solo con 2.ª pantalla), fondo pendiente en Preparado
     (`liveBackgrounds` en el almacén; pasa con goLive/showNow).
  2b. ✅ Aspecto por defecto «sombra» (imagen del usuario, EW actual), `Presentation.look` = {variant, max, refScale} con ajustes
      `projection.textMax` (110) y `refScale` (0,82); cita + traducción juntas «Génesis 1:5 (RVA)» en `.sv-ref`. Ajustes antiguos sin
      `textMax` pasan a «sombra» (SettingsRepo.get). OJO: todo campo nuevo de Presentation/Slide debe añadirse a `OutputStateSchema`.
  2. ✅ HECHO: ajuste `projection.bibleStyle` (contorno/limpio/franja), clases `bv-*` en slideview.css, `Slide.abbrev` al final del texto,
     `FONT_LIMITS` máx. 120 en canciones y Biblia (el usuario lo pidió: 230 quedaba demasiado grande). Las canciones usan el mismo
     `bibleStyle` (`Presentation.variant`, clases `bv-*` + `.song.bv-*`). Traducción «(RVR)» a 0,72 em y cita en la línea siguiente a la derecha. Antes decía — Estética de los versículos: referencia visual del usuario = letra blanca muy gruesa con contorno/sombra negra, centrada, sobre fondo,
     abreviatura «(RVR)» al final del texto y la cita («Génesis 1:2») abajo a la derecha. Ofrecer **pocos estilos** a elegir
     (p. ej. «Clásico con contorno», «Limpio», «Con franja») y la letra **siempre lo más grande posible** ocupando toda la pantalla según la cantidad de texto
     (ya existe `fitFontSize`; subir `FONT_LIMITS.bible` y reducir márgenes).
- ✅ Biblia (21-12-2026): ajustes `bible.hidden/showBooks/showChapters` (ocultar, nunca borrar desde la app), engranaje `.bible-gear`
  con menú `ContextMenu` (en `modules/media/MediaTile.tsx`), columnas con react-resizable-panels (id `gf-bible-<libros><capítulos>`),
  editor de canciones con `gf-song-editor`. Petición del usuario: que toda la interfaz que se pueda sea redimensionable.
- ✅ Preparado/En directo como lista (`SlideList` en `OutputPanels.tsx`, clases `.thumbs.slist .thumb.srow` para que las e2e sigan valiendo)
  + salida pequeña abajo (`gf-prep-split` / `gf-live-split`). Color por sección con `sectionKind` (`src/shared/slides.ts`).
- ✅ Imágenes/Vídeos como elementos del servicio (22-12-2026): pestaña «Medios» (`MediaTab` en LibraryPanel, lateral Vídeos/Imágenes),
  `mediaPresentation`, `MediaContent` en SlideView (prop `audio`: solo output.tsx, o En directo si la proyección está apagada), `VideoControls`
  en OutputPanels, `projection.video*`. Pestañas: Canciones, Biblia, Medios, Fondos, Fuentes (antes Cámaras), Presentaciones, Alertas.
  Negro/Limpiar quitan el vídeo y al volver empieza de nuevo (el usuario lo quiere así). Bucle / una vez por vídeo (v6 `media.loop`,
  icono en el clic derecho: `MenuItem.icons`). Medios y Fondos separados (v7, `MediaLib`, `useMedia(kind, lib)`); en Medios clic derecho «Añadir a fondos».
  `gfmedia://` sirve por trozos (Range/206, `parseRange` en mediaProtocol.ts): sin eso los vídeos grandes no podían saltar (se veían negros).
  v8: `media.thumb_at` (miniatura elegida) y `media.fit` (contain/fill/cover; null = normal de su biblioteca), `media:update`.
  Vista de iconos en localStorage `gf.media.view`. Fuentes = subpestaña de Medios (pestañas: Canciones, Biblia, Medios, Fondos, Presentaciones, Alertas).
  Servicio con nombre automático → día de hoy al arrancar (`src/shared/serviceDay.ts`). OJO: el color de acento del tema es `--prep` (no existe `--accent`). **Requisito del usuario (22-12-2026): los vídeos de FONDO
  van siempre sin sonido; los vídeos como elemento propio (pestaña Vídeos / medios) SÍ con audio** (con volumen y pausa).
- 🟡 Orden de estrofas (22-12-2026): migración v5 `songs.song_order`, `arrangeSlides`/`sectionNames`/`unknownOrderParts` en slides.ts,
  campo «Orden al proyectar» en SongEditor (`.se-order`), 5 unitarias en `tests/unit/order.test.ts`. Falta: e2e del campo y revisarlo en pantalla.
- ✅ Fuentes en directo (22-12-2026, borrador del usuario = editor de fuentes de EW): migración v9 `feeds` (config JSON), `FeedsRepo`,
  canales `feeds:list/save/remove`, `state/feeds.ts` (`listDevices`, `openFeed`: busca por id y luego por nombre), `modules/feeds/*`,
  `feedPresentation` + `Slide.feed` (en `OutputStateSchema`), `FeedContent` en SlideView: la cámara solo se abre con `motion`
  (proyección y monitor En directo); en Preparado/miniaturas se ve un aviso. Elemento del servicio kind `camera` (se muestra «Fuente»).
  OBS Virtual Camera solo aparece con «Iniciar cámara virtual» pulsado; NVIDIA Broadcast con su programa abierto.
  e2e con `--use-fake-device-for-media-stream`. Subpestaña Temporizadores = «llegará pronto» (el usuario la configurará más adelante).
  **Petición del usuario: por defecto TODO llena la pantalla sin deformar (`DEFAULT_FIT = 'cover'` en MediaLibrary.tsx)**, en medios,
  fondos y fuentes; se cambia con el clic derecho. `components/FeedVideo.tsx` calcula el ajuste (también con forma 4:3/16:9 forzada).
  La cámara se ve en vivo en Preparado (prop `live` de SlideView) y en la miniatura seleccionada; las demás miniaturas, en negro.
  Pantalla de inicio: `src/main/windows/splashWindow.ts` (HTML en data: URL, sin JS; `GF_NO_SPLASH=1` la desactiva: lo usan las e2e).
  Ventana mínima 640×400 (petición del usuario); `.app` con `grid-template-columns: minmax(0,1fr)` para que nada la ensanche.
  Cámara: `acquireFeed/releaseFeed` (grupo de flujos por ventana) y SlideView espera a `feedIsReady` antes del fundido.
  OJO PowerShell: `Get-Content -Raw` + `Set-Content` estropea los acentos (lee en ANSI); usar `[IO.File]` con UTF-8.
- ✅ Posición del texto (22-12-2026): `projection.textPos` top/center/bottom en Ajustes → General (`#set-tpos`); arriba = texto en el 58 % superior.
- Conocido: importar 8 Biblias bloquea ~7 s el proceso principal. ✅ Resuelto: las vistas previas siguen la forma del proyector (`--out-ar`).
### Datos
- El usuario pasó 8 Biblias (.ewb): DHH, LBLA, NTV, NVI, NVIS (solo NT), PDT, RVR60, TLA. Tienen copyright: **NUNCA subirlas al repositorio**
  (que además es PÚBLICO). Pedirle la carpeta donde las tiene en su PC para probar.
- Formato .ewb: SQLite con `header`, `books(book_info, verse_info)`, `streams` (texto zlib por libro). `verse_info` = registros de 8 bytes:
  u32 `(offset<<10|len)` desde el carácter 2 + u32 ref `0xFC000000|4*(v+256*c+65536*libro)`. Versículo vacío = agrupado con el anterior.
- El usuario trabajará desde varios PCs: siempre `git pull` al empezar y commit + `git push` a `main` al terminar (sin pull requests).

## Historial breve
- Antes de este proyecto se hizo un prototipo HTML de un solo archivo («Proyecta Studio», `/home/user/proyecta/Proyecta.html`)
  con cámaras, vídeos, Biblia importable y ventana de proyección. Sirve de referencia de ideas; GOD'S FAM es el proyecto real.
