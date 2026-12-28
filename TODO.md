# TODO — estado real de cada función

✅ Implementada y probada · 🟡 Parcial · ⏳ Pendiente · 🔌 Requiere hardware · 📜 Requiere licencia · ❔ No probada

## ▶ Siguiente versión (después de la 0.9.1; hacer cuando el usuario diga)
- ✅ Cuadro de la cita copiado de EasyWorship (28-12-2026, estudiado en el EasyWorship del usuario): tres casillas
  libro · capítulo · versículo que siempre se ven (no se puede vaciar). Clic = selecciona la casilla de debajo (azul);
  ← → pasan de casilla y dan la vuelta; Espacio/«:» libro→capítulo→versículo; letras en el libro autocompletan (si el
  libro actual encaja se queda; libro nuevo = 1:1); número en libro/capítulo = capítulo (versículo a 1); letras en los
  números no hacen nada; Retroceso selecciona la casilla y luego la anterior. Espacio en el versículo junta el siguiente
  en la misma diapositiva (petición del usuario). efKey/efFields en shared/bibleRef.ts.
- ✅ Configuración → pestaña **Biblia** (28-12-2026, petición del usuario): «Mostrar el número de cada versículo»
  (projection.bibleNumbers, activado por defecto), letra de los versículos, versículos por diapositiva y tamaño de la
  cita. Canciones se queda con su letra y MOTION. Número de versículo como en EW: grande, blanco y algo elevado.
- ✅ Editor de canciones con formato tipo Word (28-12-2026): barra «Formato» debajo de la de secciones
  (modules/songs/FormatTools.tsx): negrita (respecto al estilo, que ya es grueso salvo «Limpio»), cursiva, subrayado,
  A−/tamaño/A+, 8 colores + otro color, quitar; Ctrl+B/I/U en la letra; la selección puede abarcar varias diapositivas
  (lyricsSlices en motion.ts). Cuadro del texto por diapositiva encima de la vista previa (arrastrar = mover, se pega
  al centro; asas = tamaño), «Restablecer» y «Aplicar el mismo diseño a todas». Modelo src/shared/format.ts
  (marcas sin solapes como MOTION + oxes en %; emapFormat las mueve con su diapositiva y su trozo), migración v18
  songs.format, Slide.format/box en OutputStateSchema, se pinta con FormattedText (MotionText.tsx) en SlideView
  (pantalla y External «igual»; la franja de External usa ExternalStage y no lo enseña). Probado: 6 unitarias
  (tests/unit/format.test.ts) y prueba en la app real (formato, atajos, varias diapositivas, quitar, cuadro, a todas,
  guardar y verlo en Preparado). Falta: que el usuario lo pruebe.
- ⏳ Ajustes → Canciones: «Mostrar autor y copyright en pantalla», **desactivado por defecto** (decisión del usuario,
  27-12-2026: que por defecto no salga nada debajo de la letra). Hoy SlideView enseña `p.copyright` (autor · copyright,
  `songPresentation` en shared/slides.ts) en la primera diapositiva. Ajuste nuevo p. ej. `songs.showCredits` (false);
  ajustes antiguos sin el campo = false. Las canciones de muestra tienen autor «Canción de prueba».
- ✅ Biblia «como EasyWorship» en la forma de poner y preparar versos (28-12-2026, mirado en EW 2009 del usuario;
  el aspecto de GOD'S FAM NO cambia, lo pidió él): busca mientras se escribe la cita (Preparado al momento, Intro
  proyecta), lista con el libro entero seguido (`bibles:book`, «2:25, 3:1…») que baja sola al versículo, recuerda el
  versículo al cambiar de pestaña (variable `kept`) y de traducción, volver a pulsar el mismo versículo lo prepara otra
  vez (contador `pick`; antes no cargaba tras una cámara), lupa que busca sola y deja ver cada resultado en Preparado
  sin cerrar la lista. La lista no bajaba: `.bible-area` estaba solo en insight.css (carga al abrir INSIGHT).
- ✅ Ctrl+A no hace nada (es un atajo de OBS en la iglesia): `utils/ctrlA.ts`, también la «a» con Ctrl soltada
  justo antes (escribía «a» → Amós). Solo el editor de letra (textarea) conserva seleccionar todo.
- ✅ «Limpiar» se queda puesto hasta volver a pulsarlo (al pasar de diapositiva y con un pasaje nuevo); un vídeo,
  imagen, cámara o temporizador nuevo sí se ve (`keepClear` en projection.ts).
- ✅ Aviso falso «pantalla de proyección no conectada»: Windows cambia el número de la pantalla; se guarda también su
  nombre (`outputs.projectionDisplayLabel`, `shared/screens.ts`) y el proceso principal corrige el número solo.
  CHECK ya no da error si se proyecta en la otra pantalla. 🔌 Sin probar con el proyector real.
- ✅ External: la cita abajo a la derecha ya no se monta encima de la letra; sombras nuevas (fuerte, contorno grueso,
  contorno + sombra, halo oscuro) para leer con fondo transparente aunque detrás haya blanco.

## Versión 0.9.1 «Kairós» (publicada como borrador el 27-12-2026)
- ✅ «Guardar una copia en mi PC…» en la galería MEDIA (`shop:saveCopy`): hecho y probado en la rama `jarvis`, sale con esta versión.
- ✅ Vídeo «Entre líneas» (0.9.1 + MEDIA rev 10): la palabra resaltada solo en versículos reales, sacados de las Biblias instaladas en el PC
  (`shop:verses` → `BiblesRepo.wordContexts`); si no sale en la Biblia, va como título encima de versículos reales.
  Necesita el programa nuevo (con uno antiguo usa el texto de muestra incluido).
  **Decisión del usuario (27-12-2026): NO publicar «Entre líneas» en MEDIA (push a main) hasta publicar esta versión
  del programa; salen juntos.** Está en `jarvis` (designs/entre-lineas.js registrado en index.html y live.html).
- ✅ **Kairós** (27-12-2026, nombre elegido por el usuario; la explicación de la palabra sale al pasar el cursor): botón al
  lado de «Reloj» para proyectar a una hora («A las…») o dentro de un tiempo («Dentro de…»). De momento: temporizadores,
  Medios (vídeos, imágenes, fuentes) y Fondos (cambia el fondo de canciones y versículos). Lo programado y cuánto falta:
  en el panel, en el propio botón y en el centro de la barra de abajo. Reglas del usuario: proyectar a mano quita lo que
  puso Kairós, pero lo pendiente sigue; lo que se pasó de hora con el programa cerrado no se proyecta.
  `src/shared/kairos.ts` (reglas + pruebas), `state/kairos.ts` (una comprobación por segundo solo si hay algo programado;
  guardado en localStorage `gf.kairos`), `modules/kairos/`. Más tipos (canciones, Biblia…) en versiones posteriores.
- ✅ Lista del usuario tras probar Kairós (27-12-2026): selector con miniaturas FIJAS (`components/ThumbSelect.tsx`) en
  Kairós y External Projection; External: «De mi PC…» (lo añade a Fondos y lo elige); carpetas dentro de carpetas en
  Fondos, Imágenes, Vídeos, Fuentes y Temporizadores (migración v17: `media_folders.parent_id`, places feeds/timers,
  `feeds.folder_id`/`timers.folder_id`; lógica común en `components/LibFolders.tsx`); clic derecho: cambiar nombre
  (también fuentes y temporizadores), miniatura (vídeos y fuentes: foto fija de la cámara, se saca sola la primera vez),
  mover a carpeta y «Ordenar por» (nombre, fecha; en Fondos también tipo), que se recuerda por biblioteca.

## Fase 1 — Fundamentos

| Función | Estado | Cómo se probó |
|---|---|---|
| Arranque de la app (Electron + React + TS) | ✅ | e2e: arranque real con Playwright (Linux/Xvfb) |
| Arranque en Windows 10/11 | ❔ | Paquete de Windows generado; **falta abrirlo en un PC con Windows** |
| Interfaz principal y menús | ✅ | e2e: menús, pestañas, título, versión |
| Paneles redimensionables que recuerdan el tamaño | 🟡 | Funcionan; no hay prueba automática del guardado del tamaño |
| SQLite + migraciones | ✅ | unitarias: esquema, reapertura, versión más nueva, migración fallida sin cambios |
| Comprobación de integridad al iniciar | ✅ | unitaria + barra de estado |
| Copia automática al iniciar / manual / conservar N | ✅ | unitarias + e2e |
| Restaurar copia de seguridad | ⏳ | Fase 6 (por ahora: copiar el archivo a mano) |
| Configuración persistente y validada | ✅ | unitarias + e2e (persiste tras reiniciar) |
| Detección de pantallas | 🟡 | e2e con 1 pantalla virtual; 🔌 **falta probar con proyector real** |
| Aviso al desconectar o conectar un monitor | 🔌 | Programado (`display-added`/`removed`); sin probar con hardware |
| Canciones: crear, editar, borrar, favoritas, búsqueda sin acentos | ✅ | unitarias + e2e |
| Servicios: añadir, reordenar arrastrando, duplicar, quitar, persistencia | ✅ | unitarias + e2e |
| Abrir, duplicar o eliminar servicios anteriores | 🟡 | Unitarias; el diálogo no tiene prueba e2e |
| IPC seguro (lista cerrada + validación) | ✅ | e2e: canal desconocido rechazado, datos inválidos rechazados, sin `require`/`process` |
| Modo offline | ✅ | e2e: `fetch` a Internet bloqueado; ejecución sin ningún intento de conexión (verificado en el proxy) |
| Registro de errores en archivo | 🟡 | Se escribe; la rotación no tiene prueba |
| Versión portable Windows (ZIP x64) | 🟡 | Se genera en Linux (`npm run dist:zip`, 159 MB); exe con versión, nombre e icono comprobados; **sin abrir aún en Windows** |
| Instalador Windows (NSIS x64) | 🟡 | En Linux el paso final falla porque Wine se cae en el servidor (`Segmentation fault`) y produce un .exe incompleto de 317 KB, **no válido**. Se generará en Windows real con GitHub Actions (`.github/workflows/windows.yml`), que también ejecuta todas las pruebas en Windows |
| Fuente de interfaz Arial / proyección Tahoma por defecto | 🟡 | Arial aplicada; Tahoma guardada como ajuste, se usará al proyectar (Fase 2) |

## Fase 1 — Núcleo funcional (en curso)
- [x] ✅ Ventana de proyección (2.ª ventana con el texto, probada en e2e) · 🔌 sin probar con dos monitores reales
- [x] ✅ Diapositivas desde la letra (línea en blanco, etiquetas [Coro]/[Verso N]) con ajuste automático de letra (SlideView)
- [x] ✅ Editor de canciones por diapositivas (secciones, cortar, dividir cada N líneas, vista previa, Ctrl+S)
- [x] ✅ Preparado → En directo, siguiente/anterior, negro, blanco, logo, limpiar, F5 y atajos
- [x] ✅ Biblia: importar .ewb, ir a referencia, buscar palabras, rangos (Mayús+clic), recientes/favoritos, estilo fijo · ❔ probada con Biblia sintética; con las 8 reales solo la importación (unitarias)
- [x] ✅ Fuentes en directo (Medios → Fuentes): cámaras, capturadoras HDMI→USB, cámara virtual de OBS, NVIDIA Broadcast; editor con vista previa en vivo, sonido, resolución, img/s, forma y volumen · probado en e2e con cámara simulada · 🔌 sin probar con cámaras reales de la iglesia
- [x] ✅ GOD'S FAM CHECK y vigilancia del equipo (🔌 falta probar con el proyector, cámaras y la temperatura en el PC de la iglesia)
- [x] ✅ Asistente «¿Qué canciones tenemos para hoy?»
- [x] ✅ Temporizadores (editor, 7 estilos, fondo liso o por defecto, controles en directo; e2e y unitarias)
- [ ] Orden de estrofas y repeticiones dentro de la canción
- [x] ✅ Plantillas de texto (0.3.0) y diapositiva de texto · fondos por tipo/canción/diapositiva
- [ ] Carpetas y categorías; importar OpenLyrics · [x] ✅ importar canciones .txt (0.3.0)
- [x] ✅ Deshacer/rehacer del servicio + Papelera 60 días (0.3.0) · ✅ exportar/importar servicio .gfservicio

Planificación completa por fases: `ROADMAP.md` (máster vigente). Fallos de protección de datos detectados (Fase 1):
- [x] ✅ R1 Las copias previas a una migración ya no se borran solas (prueba unitaria)
- [x] ✅ R2 Cada copia se verifica (quick_check en solo lectura); si sale dañada se descarta y se avisa
- [x] ✅ R3 Tabla `schema_history` (v11)
- [x] ✅ R4 Restaurar copia desde la app (con historial en Ajustes → Actualizaciones)
- [x] ✅ R5 Mensaje claro si la base de datos es de una versión más nueva (no se toca nada y ofrece volver a la versión anterior)

## GOD'S FAM INSIGHT
- ✅ Panel, motor temático local, base revisada (38 temas, 301 pasajes), comparar traducciones, añadir en orden sin duplicados.
- ⏳ Ampliar la base con más temas revisados (paquetes nuevos en src/shared/insight/topics.ts).
- ⏳ Que el usuario revise las explicaciones y la selección de pasajes (decisión pastoral).

## GOD'S FAM SUNDAY (control sencillo y remoto por red local)
- ✅ Paso 1: modo Sunday en el ordenador (e2e + capturas).
- ✅ Paso 2: servidor local con PIN (Ajustes → Sunday (móvil): encender, IP, puerto, QR, PIN, dispositivos).
- ✅ Paso 3: página web responsive para móvil/tableta (probada a 375 px en el navegador, por la IP de la Wi-Fi).
- ✅ Paso 4: sincronización en tiempo real (SSE) y reconexión automática del navegador; órdenes reintentadas con el mismo id.
- ✅ Paso 5: sesiones por dispositivo, permisos (Proyección / Servicio / Multimedia), desconectar uno o todos, cambiar PIN.
- 🟡 Paso 6: pruebas automáticas (PIN incorrecto, bloqueo, Host/Origin, duplicados, varios dispositivos, apagar/encender);
  falta probar un corte real de Wi-Fi con un móvil de verdad.
- 🔌 Probar en Android, iPhone, tableta, otro ordenador, Ethernet + Wi-Fi.

## Pendiente de decisión del usuario
- Repositorio público (decisión actual) o privado: con privado, las actualizaciones automáticas necesitarían otro repositorio público para las Releases
- Firma de código del instalador (tiene coste anual; sin ella Windows avisa al instalar)
- Traducciones bíblicas a usar y su licencia (de momento solo en el PC del usuario, nunca en el repositorio)

## Alertas, Reloj y Presentaciones (22-12-2026)
- ✅ Alertas (pasan / fijas, guardadas, botón de la barra), reloj de esquina (hora / cuenta atrás), presentaciones PowerPoint y PDF: unitarias + e2e (PDF real con el lector de Windows).
- ✅ PowerPoint probado a mano en este PC (3 de 4 diapositivas: la oculta se salta). 🔌 Sin probar en un PC sin PowerPoint (debe avisar y sugerir PDF) ni con presentaciones grandes (100+ diapositivas).
- ✅ 0.3.0: modo emergencia (F9, Mayús+F9, recuperación automática de la proyección) · modo ensayo · perfiles de pantalla · buscar en todo (Ctrl+Espacio). 🔌 Falta probar la recuperación con un proyector real desconectándolo.
- ⏳ Pendiente en menús: Pantalla de escenario, OBS, NDI.
