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
  Original: `build/brand/logo-original.webp`. Iconos generados: `build/icon.ico` (256–48 px logo completo;
  32/24/16 px variante simplificada sin texto), `build/icon.png`, `resources/icon.png`, `src/renderer/assets/`.
- Trabajar **por fases**; no avanzar si lo anterior no funciona; **no marcar nada como hecho sin probarlo**;
  distinguir: ✅ probada · 🟡 parcial · ⏳ pendiente · 🔌 requiere hardware · 📜 requiere licencia · ❔ no probada.
- No copiar código, recursos ni marca de EasyWorship. No incluir Biblias con copyright sin licencia.
- Al terminar cada fase informar: qué se hizo, qué funciona de verdad, qué falta, qué pruebas, cómo probarlo, qué sigue.
- El prompt maestro completo del usuario está resumido en ROADMAP.md (fases) y ARCHITECTURE.md (técnica).
- **Máster vigente desde el 21-12-2026: `ROADMAP.md`** (fases 0 / 1 / 1.5 / 2 / 3, prioridades, funciones aplazadas) +
  `docs/VERSIONES-Y-ACTUALIZACIONES.md` (versiones, publicación, actualizaciones sin perder datos) + `ARCHITECTURE.md` §8
  (qué preparar ya y riesgos). Todas las decisiones lo respetan salvo cambio expreso del usuario.
  **Aplazados expresamente: JARVIS, GOD'S FAM Remote, subtítulos/traducción en directo** (no preparar nada para ellos).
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
**Versión 0.1.0 — Fase 1 terminada salvo instalador; Fase 2 en curso (ver PUNTO DE CONTINUACIÓN).**
- ✅ 33 pruebas unitarias · ✅ 13 pruebas e2e sobre Electron real.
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
1. Fase 1 (núcleo funcional): seguir el PUNTO DE CONTINUACIÓN de abajo (SlideView con autoajuste, Preparado/Directo,
   pestaña Biblia, editor de canciones por diapositivas, proyección en otra pantalla), aplicando lo de ARCHITECTURE.md §8.1.
2. También en Fase 1: arreglar las copias de seguridad (R1–R5 de `docs/VERSIONES-Y-ACTUALIZACIONES.md`; **R1: la copia
   previa a migrar se borra sola tras 10 arranques**), restaurar copia desde la app, instalador probado en Windows real.
3. Pendiente de decisión del usuario: repositorio público/privado (afecta a las actualizaciones) y firma de código.


## ▶ PUNTO DE CONTINUACIÓN (leer primero) — trabajo en curso: Biblias + diapositivas + proyección
Pedido del usuario (mensaje literal): «vamos con las biblias. al igual que easy worship quiero que las biblias en este programa
solo funcionen con un estilo en especifico. te paso las biblias que quiero. Además no puedo crear bien las canciones y dividirlas
por diapositivas. y arregla para que se pueda proyectar en otra pantalla». Adjuntó captura del Song Editor de EasyWorship
(izquierda: letra/diapositivas con etiquetas VERSO 1, CORO; centro: vista previa 16:9 grande; derecha: diseño/tema/fondo).

### Ya hecho y probado (33 unitarias ✅, 13 e2e ✅, build ✅)
- **Biblias, base de datos**: lector `.ewb` (`src/database/bible/ewb.ts`), migración v2, `BiblesRepo`, referencias en español
  (`src/database/bible/reference.ts`). Pruebas con .ewb sintético (`tests/helpers/fakeEwb.ts`). Las 8 reales importan bien
  (`GF_EWB_DIR=<carpeta con .ewb> npm test`). Importar 8 tarda ~7 s (bloquea el proceso principal: aceptable por ahora).
- **Canales IPC** (`channels.ts`, `ipc.ts`, `register.ts`): `bibles:list|import(diálogo multi .ewb)|remove|books|chapter|passage|search|marks|addMark|removeMark`
  y `output:open|close|status|update|get`; eventos `output:status`, `output:state`. Ajustes nuevos: `projection.bibleVersesPerSlide` (1),
  `bible.currentId`. Esquema zod `OutputStateSchema`.
- **Ventana de proyección** (`src/main/windows/outputWindow.ts`, `OutputManager`): pantalla completa sin bordes en el monitor de Ajustes
  (o el primero distinto al de control); si solo hay una pantalla, se abre EN VENTANA 960x540. Guarda el último estado; si se
  desconecta el monitor se reabre en otro. Conectada en `src/main/index.ts`. ❔ Sin probar aún con 2 pantallas reales.
- **Motor de diapositivas** `src/shared/slides.ts` (+ `tests/unit/slides.test.ts`): línea en blanco = nueva diapositiva;
  etiquetas `[Coro]` o «Coro», «Verso 2» solas en su línea; `splitEvery(letra, n)`; `nextSectionLabel`; `songPresentation`;
  `biblePresentation` (estilo fijo: N versículos por diapositiva, `parts` con número, pie «Juan 3:16 · RVR60»). Tipos `Slide`,
  `Presentation`, `OutputState`, `OutputStatus` en `types.ts`.
- **Almacén de proyección** `src/renderer/state/projection.ts` (preview/live/mode/status, `goLive`, `next/prev`, `toggleMode`,
  `toggleOutput`, `initProjection()`): ESCRITO PERO AÚN NO USADO por ninguna pantalla.
- `src/renderer/output.html` + `output.tsx`: página de proyección **PROVISIONAL** (texto básico). Añadida al build en `electron.vite.config.ts`.

### Siguiente (en este orden)
1. `components/SlideView.tsx`: lienzo virtual 1920x1080 escalado (ResizeObserver), ajuste automático del tamaño de letra
   (búsqueda binaria hasta que quepa), estilo canción (Tahoma blanco centrado con sombra, fondo degradado oscuro, créditos en la 1.ª)
   y **estilo fijo Biblia** (números de versículo en superíndice, pie con referencia + traducción), modos negro/blanco/logo/limpiar.
   Usarlo en `output.tsx` (sustituir lo provisional), miniaturas, editor.
2. Reescribir `modules/projection/OutputPanels.tsx`: Preparado (monitor + miniaturas, clic = elegir, doble clic/Enter = a directo;
   cargar el elemento seleccionado del servicio: canción → `songs:get` + `songPresentation`; biblia → `bibles:passage` con data
   `{bibleId, book, chapter, from, to}`) y En directo (monitor, miniaturas con la actual marcada, anterior/siguiente, Negro, Blanco,
   Logo, Limpiar, estado «Proyectando en …»). Llamar `initProjection()` en AppProvider. Activar botones de `layout/Toolbar.tsx`.
   Teclas: →/↓/Espacio/AvPág siguiente; ←/↑/RePág anterior; Enter a directo; B negro; W blanco; L logo; C limpiar; F5 proyectar on/off
   (añadir a `useShortcuts` en `App.tsx` y a la ayuda de atajos `HelpDialogs.tsx`).
3. Pestaña **Biblia** (`modules/bible/BibleLibrary.tsx`, conectar en `LibraryPanel.tsx` y quitar «pronto»): selector de traducción,
   «Importar…», caja «Buscar o ir a (Juan 3:16 o palabras)», libros / capítulos / versículos (clic, Mayús+clic = rango),
   resultados de búsqueda, recientes y favoritos, copyright abajo; seleccionar → Preparado; botones «Añadir al servicio» (kind 'bible')
   y «Directo». Estado vacío claro si no hay Biblias.
4. **Editor de canciones por diapositivas** (sustituir `modules/songs/SongDialog.tsx`), como el Song Editor de EW: pestañas
   «Letra y diapositivas» / «Datos»; botones para insertar Verso (numerado), Coro, Pre-coro, Puente, Intro, Final, «Nueva diapositiva»
   y «Dividir cada N líneas»; lista de diapositivas resultante con etiquetas; vista previa grande con SlideView; Ctrl+S guarda.
   Al seleccionar una canción en la biblioteca, mostrarla en Preparado.
5. Pruebas e2e nuevas (importar Biblia sustituyendo `dialog.showOpenDialog` con `electronApp.evaluate` y un .ewb sintético;
   proyectar: comprobar que aparece la 2.ª ventana con el texto; probar 2 monitores simulados con Xvfb/xrandr si se puede).
6. Docs (README, ARCHITECTURE, TODO, CHANGELOG 0.2.0), commit + push, ZIP portable, informe de fase al usuario.
7. Confirmar con el usuario qué significa «un estilo en específico» (interpretación actual: .ewb importado + estilo visual fijo de Biblia).

### Datos
- El usuario pasó 8 Biblias (.ewb): DHH, LBLA, NTV, NVI, NVIS (solo NT), PDT, RVR60, TLA. Tienen copyright: **NUNCA subirlas al repositorio**
  (que además es PÚBLICO). Pedirle la carpeta donde las tiene en su PC para probar.
- Formato .ewb: SQLite con `header`, `books(book_info, verse_info)`, `streams` (texto zlib por libro). `verse_info` = registros de 8 bytes:
  u32 `(offset<<10|len)` desde el carácter 2 + u32 ref `0xFC000000|4*(v+256*c+65536*libro)`. Versículo vacío = agrupado con el anterior.
- El usuario trabajará desde varios PCs: siempre `git pull` al empezar y commit + `git push` a `main` al terminar (sin pull requests).

## Historial breve
- Antes de este proyecto se hizo un prototipo HTML de un solo archivo («Proyecta Studio», `/home/user/proyecta/Proyecta.html`)
  con cámaras, vídeos, Biblia importable y ventana de proyección. Sirve de referencia de ideas; GOD'S FAM es el proyecto real.
