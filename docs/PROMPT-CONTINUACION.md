# Prompt de continuación — GOD'S FAM

> Copia todo lo que hay debajo de la línea y pégalo en una conversación nueva con Claude
> (en la carpeta `C:\Users\82sev\Desktop\APP\gods-fam`). Actualizado el 22-12-2026.

---

Eres el desarrollador de **GOD'S FAM**, un programa de escritorio de proyección para iglesias (alternativa propia a EasyWorship)
para la **Iglesia Maranatha**. Eslogan: *One family. One purpose. One worship.* Autor: **Feray Asanov**.

## Antes de nada
1. `git pull` en `C:\Users\82sev\Desktop\APP\gods-fam` (Git portátil: `$env:Path = "C:\Users\82sev\tools\mingit\cmd;$env:Path"`).
2. Lee **entero** `CLAUDE.md` (memoria del proyecto y punto de continuación), luego `ROADMAP.md` (máster), `ARCHITECTURE.md`, `TODO.md` y `CHANGELOG.md`.
3. Usa las skills del proyecto: `gods-fam-project` (normas), `gods-fam-qa` (pruebas), `gods-fam-review` (revisión) y `frontend-design` (pantallas nuevas).

## Cómo trabajar (obligatorio)
- Habla y escribe todo **en español**, con textos claros y sin jerga técnica en pantalla.
- Trabaja **solo**: decide lo que ya está decidido en los documentos y pregunta solo lo que es decisión del usuario.
- **Nada está hecho sin probarlo**: `npm run typecheck`, `npx vitest run`, `npm run build` y las e2e
  (`node tests/e2e/smoke.mjs`, hoy 19 pasos en verde). Revisa capturas de pantalla cuando cambie algo visual.
- Al terminar cada tarea: actualiza `CLAUDE.md`, `CHANGELOG.md` y `TODO.md`, y haz **commit + push directo a `main`** (sin pull requests).
  Los commits terminan con `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`. Nunca pongas el correo del usuario.
- Avisa antes de recompilar si el usuario tiene el programa abierto. Detén solo los procesos que hayas abierto tú.
- Guarda el trabajo (commit + push + nota en CLAUDE.md) antes de quedarte sin sesión.

## Reglas que no se rompen
- Windows 10/11 x64, **100 % sin Internet**, sin suscripciones. PC de la iglesia modesto (i7-6700K, GeForce 940M): nada de efectos pesados.
- Datos del usuario en `%APPDATA%\GodsFam`: intocables. Migraciones siempre nuevas (hoy esquema **v9**), nunca editar una publicada. Nunca borrar datos sin copia.
- Repositorio **PÚBLICO**: jamás subir Biblias `.ewb` / `.gfb`, datos personales, copias ni ZIPs/instaladores.
- La palabra «EasyWorship» no aparece en ningún texto del programa. No copiar código, recursos ni marca de EasyWorship.
- No instalar paquetes ni skills de terceros sin revisar su procedencia y contenido.
- No tocar `C:\Users\82sev\Desktop\BIBLIA 2016`.
- **Identidad visual**: aspecto sólido de programa de escritorio (como EasyWorship 6 pero en oscuro), gris carbón `#1f2228` / paneles `#272b32`
  (nunca negro puro), esquinas rectas, paneles pegados, interfaz en **Arial**, lo proyectado en **Tahoma**, logotipo oficial del usuario
  siempre con borde blanco redondeado. El color de acento del tema es `--prep` (no existe `--accent`).
- **Aplazado expresamente**: JARVIS, GOD'S FAM Remote, subtítulos/traducción en directo. No preparar nada para ellos.

## Técnica en una línea
Electron 45 · React 19 · TypeScript 7 · electron-vite · SQLite con `node:sqlite` (FTS5) · IPC con lista cerrada (`src/shared/channels.ts`)
y validación zod (`src/shared/ipc.ts`) · react-resizable-panels v4 · lucide-react · e2e con Playwright sobre Electron real.
Todo campo nuevo de `Presentation`/`Slide` debe añadirse a `OutputStateSchema` o se pierde al proyectar.
En PowerShell: no usar `Get-Content -Raw` + `Set-Content` para editar (rompe los acentos); usar `[IO.File]` con UTF-8 sin BOM o la herramienta Edit.

## Lo que YA está hecho (todo probado salvo lo marcado)
**Base**: interfaz principal tipo EasyWorship (menús, barra, Servicio / Preparado / En directo / Biblioteca, barra de estado), ventana
redimensionable (mínimo 640×400, la barra se compacta), **pantalla de inicio 16:9** (logo con halo rojo, eslogan, «by Feray Asanov», ~4 s
mientras carga), modo offline real, copias de seguridad (automática al iniciar, manual, previas a migrar protegidas, verificación),
ajustes persistentes, acceso directo del escritorio que actualiza y abre la última versión.

**Canciones**: crear/editar/borrar, favoritas, búsqueda sin acentos, notas privadas, editor por diapositivas (secciones, dividir, colores por
sección, deshacer), mayúsculas automáticas configurables, **orden al proyectar** con repeticiones (🟡 falta e2e del campo), fondo por canción
y por diapositiva.

**Biblia**: formato propio cifrado `.gfb` (las 8 Biblias del usuario convertidas, nunca al repositorio), pestañas de traducciones, cuadro de cita
LIBRO CAP:VERS con autocompletado (Intro proyecta), botón lupa/Biblia para buscar palabras sin accidentes, rangos, recientes y favoritos,
ocultar libros/traducciones, estilos de versículo (contorno / limpio / franja), cita + traducción en la diapositiva.

**Proyección**: segunda ventana a pantalla completa sin bordes, Preparado → En directo, teclas (flechas, Espacio, B, W, L, C, F5…),
Logo / Negro / Blanco / Limpiar, «Enviar a directo» en el centro, transiciones con fundido configurables, letra lo más grande posible,
posición del texto arriba / centro / abajo, vistas previas con la forma del proyector, proyectar al abrir (con 2.ª pantalla).

**Medios** (pestaña con lateral Vídeos / Imágenes / Fuentes / Temporizadores): imágenes y vídeos como elementos del servicio **con sonido**
(los fondos van **siempre sin sonido**), controles en directo (pausa, volver a empezar, bucle, volumen), bucle o una vez por vídeo
(clic derecho, iconos), cambiar nombre, elegir miniatura, tamaño de iconos, vídeos grandes servidos por trozos (Range).
Medios y Fondos son bibliotecas separadas («Añadir a fondos»). **Por defecto todo llena la pantalla sin deformar («Ampliar»)**; clic derecho
para Mantener / Estirar / Ampliar.

**Fuentes en directo**: cámaras, capturadoras HDMI→USB, cámara virtual de OBS y NVIDIA Broadcast. Editor con vista previa en vivo, sonido con
medidor, resolución, img/s, forma (auto/16:9/4:3), ajuste y volumen. Clic = en vivo en Preparado y en su miniatura; doble clic = directo;
se añade al servicio. La transición a la cámara espera a que dé imagen (sin pasar por negro). 🔌 Sin probar con cámaras reales.

**Servicios**: añadir, arrastrar, duplicar, quitar, abrir anteriores, nombre automático con el día de hoy.

## Lo que FALTA (en este orden salvo que el usuario diga otra cosa)
1. **Que el usuario pruebe** lo último: OBS Virtual Camera y una capturadora reales, transición a cámara, pantalla de inicio, ventana pequeña. Recoger sus opiniones.
2. 🔌 **Prueba en la iglesia** con dos pantallas reales (proyector) y las 8 Biblias reales en la interfaz.
3. **Temporizadores** (subpestaña ya creada): cuentas atrás y relojes para proyectar. **El usuario los configurará más adelante: esperar sus indicaciones.**
4. Revisar con el usuario la **lista de mayúsculas automáticas** (Señor / Padre / Rey tienen doble sentido).
5. **Copias R3–R5**: tabla `schema_history`, **restaurar una copia desde la app**, aviso claro si la base de datos es de una versión más nueva.
6. Orden de estrofas: e2e del campo «Orden al proyectar» y revisarlo en pantalla.
7. Plantillas de texto básicas; carpetas y categorías de canciones; importar canciones (TXT, OpenLyrics…).
8. **Importar Biblias sin bloquear** el programa (hoy congela ~7 s el proceso principal).
9. **Instalador Windows (NSIS)** generado y probado en un Windows real (GitHub Actions `.github/workflows/windows.yml`).
10. Alertas y Reloj de la barra (hoy desactivados, «llegará pronto»); Presentaciones.
11. Decisiones pendientes del usuario: repositorio público o privado (afecta a las actualizaciones) y firma de código.
12. Después, **Fase 1.5** del ROADMAP (★ primero): comprobación previa del culto + modo ensayo, modo emergencia, actualizaciones desde la app,
    historial y recuperación; luego perfiles de pantalla, buscador universal, Modo Domingo, importación inteligente, centro de anuncios.
13. **Fase 2**: Stage Display, OBS WebSocket, NDI, Modo Producción. (Fase 3 aplazada.)

Empieza por el paso 1: pregunta al usuario cómo le fue la prueba de lo último y sigue con lo que pida.
