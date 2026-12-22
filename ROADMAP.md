# GOD'S FAM — Máster de desarrollo y hoja de ruta

> One family. One purpose. One worship.

Este documento es el **máster vigente** del proyecto (actualizado el 21-12-2026). Todas las decisiones de desarrollo
lo respetan salvo que el usuario indique expresamente un cambio. Las fases son **orientativas**: no obligan a hacerlo
todo a la vez, pero sí a respetar las dependencias (no se empieza algo cuya base no funciona).

Documentos relacionados: `CLAUDE.md` (memoria y preferencias) · `ARCHITECTURE.md` (técnica y preparación para fases
futuras) · `docs/VERSIONES-Y-ACTUALIZACIONES.md` (versiones, publicación y actualizaciones) · `TODO.md` (estado real).

Estados que se usan en todo el proyecto:
✅ implementada y probada · 🟡 parcial · ⏳ pendiente · 🔌 requiere hardware · 📜 requiere licencia · ❔ no probada

---

## 1. Principios que no cambian

1. Fiabilidad antes que espectacularidad.
2. Funcionamiento offline real de todas las funciones principales.
3. Interfaz sencilla para voluntarios y potente para operadores avanzados.
4. Nada que comprometa la estabilidad del núcleo.
5. No reconstruir la aplicación desde cero para añadir módulos futuros.
6. Compatibilidad con los datos y servicios de versiones anteriores.
7. Optimizada para ordenadores modestos (referencia: i7-6700K, 16 GB, GeForce 940M).
8. Ninguna función se declara terminada sin haberla probado de verdad.
9. Arquitectura modular, preparada para ampliaciones.
10. Sin suscripciones ni dependencias online obligatorias.
11. Estabilidad y protección de los datos por encima de la comodidad de actualizar.

## 2. Prioridad actual

**Conseguir una versión que se pueda usar en un culto real.** Eso es la Fase 1. Las funciones nuevas de este máster
**no se desarrollan todavía**: se planifican aquí y solo se prepara en el código lo imprescindible para no tener que
rehacer nada después (ver `ARCHITECTURE.md` §8). El trabajo en curso es el «PUNTO DE CONTINUACIÓN» de `CLAUDE.md`
(Biblia, editor de canciones por diapositivas, proyección en otra pantalla).

---

## 3. Fases

### FASE 0 — Fundamentos (`0.1.x`) — casi terminada

| Elemento | Estado |
|---|---|
| Arquitectura Electron + React + TypeScript, procesos aislados | ✅ |
| Base de datos SQLite con migraciones versionadas y búsqueda sin acentos | ✅ |
| Interfaz principal (menús, paneles, barra de estado) | ✅ |
| Seguridad (aislamiento, sandbox, IPC cerrado y validado, CSP, modo offline) | ✅ |
| Sistema de módulos (carpetas por módulo, ErrorBoundary por módulo) | ✅ |
| Datos del usuario separados de la instalación (`%APPDATA%\GodsFam`) | ✅ |
| Copias de seguridad al iniciar, manuales y antes de migrar | ✅ (ver riesgo R1) |
| Estructura de versiones (versión incrustada al compilar, CHANGELOG) | ✅ |
| Git y GitHub, CI en Windows real | ✅ |
| Instalador Windows NSIS | 🟡 se genera en GitHub Actions; ❔ sin instalar aún en un PC real |
| Actualizaciones | ⏳ Fase 1.5 (ver `docs/VERSIONES-Y-ACTUALIZACIONES.md`) |

### FASE 1 — Núcleo funcional (`0.2.x → 0.5.x`) — EN CURSO, prioridad absoluta

Objetivo: proyectar un culto completo de canciones, versículos, imágenes y vídeos en una segunda pantalla real.

* **Biblias**: importar los `.ewb` del usuario, buscar por referencia y por palabras, rangos, recientes y favoritos,
  estilo fijo de proyección. (Base de datos ✅; pestaña ⏳.)
* **Canciones**: editor por diapositivas (verso, coro, puente…, dividir cada N líneas, orden), vista previa fiel.
* **Servicios**: ✅ básicos; cargar cada elemento en Preparado.
* **Motor de diapositivas** (✅ en `src/shared/slides.ts`) y **componente único de dibujo** de diapositivas.
* **Preparado y En directo**, anterior/siguiente, Negro, Blanco, Logo, Limpiar, atajos de teclado.
* **Proyección** en la pantalla elegida, con recuperación si se desconecta. 🔌 Probar con 2 pantallas reales.
* **Autoajuste** de diapositivas (fase 1.0 del máster): tamaño de letra automático, saltos de línea naturales,
  márgenes seguros, sin texto cortado, distintas proporciones, vista previa idéntica a la proyección,
  y opción de desactivarlo y ajustar a mano.
* **Multimedia básica**: imágenes y vídeos por referencia (ruta + huella), reproducción en la salida.
* **Fondos** básicos (color, degradado, imagen, vídeo) y plantillas de texto (Tahoma por defecto).
* **Backups y recuperación básica**: restaurar una copia desde la app, copias que no se pierden (R1),
  verificación de la copia antes de migrar.
* **Instalador Windows** probado en un PC real; versiones internas de prueba.
* **Pruebas de instalación y de migración** de la base de datos con datos reales.

Aceptación: un culto real de principio a fin en el PC de la iglesia con proyector, sin fallos bloqueantes.

### FASE 1.5 — Experiencia y fiabilidad (`0.6.x → 1.0.0`)

Se ordena por prioridad. Las marcadas ★ son prioritarias para la `1.0.0`.

| # | Función | Prioridad | Depende de |
|---|---|---|---|
| H | ★ **Detector de errores y comprobación previa del culto** + **modo ensayo** (recorrer el servicio sin proyectar al público). Informe con errores críticos, advertencias y recomendaciones: medios inexistentes, vídeos que no abren, imágenes perdidas, diapositivas vacías, canciones sin contenido, Biblias no disponibles, fuentes no instaladas, pantallas mal configuradas, problemas de resolución. | **Máxima** | Servicios, multimedia por referencia, perfiles de pantalla |
| I | ★ **Modo emergencia**: volver a negro o a una diapositiva segura con una tecla, detener un vídeo bloqueado, recuperar la proyección si se pierde una pantalla, mensaje/fondo de emergencia, que un fallo multimedia no cierre la app. | **Máxima** | Ventana de proyección (Fase 1) |
| — | ★ **Actualizaciones desde la app** (electron-updater + GitHub Releases), CHANGELOG, protección de datos | Alta | Instalador NSIS probado, migraciones seguras |
| D | ★ **Historial y recuperación**: deshacer/rehacer, historial de cambios de canciones, recuperar servicios y diapositivas borradas, restaurar versiones, copias automáticas, protección ante cierres inesperados. | Alta | Repositorios (todas las escrituras pasan por ellos) |
| J | **Perfiles de pantalla y configuración**: resolución, pantalla de proyección, monitor de operador, escenario, posición de ventanas, aspecto, fuentes, plantillas. | Alta | Proyección (Fase 1) |
| A | **Buscador universal** (canciones, versículos, presentaciones, imágenes, vídeos, fondos), sin tildes ni mayúsculas; complementa, no sustituye, a los buscadores de cada biblioteca. | Media | Bibliotecas con búsqueda FTS propia |
| C1 | **Modo Domingo**: interfaz simplificada (canciones, Biblia, servicio, Preparado/Directo, botones grandes, Negro/Blanco/Logo/Limpiar). Mismo motor y mismos datos que el Modo Producción. | Media | Comandos centralizados |
| K | **Importación inteligente**: canciones y bibliotecas de otros programas, PowerPoint, imágenes, vídeos, servicios; conservar formato, informar de incompatibilidades y revisar antes de incorporar. | Media | Bibliotecas de Fase 1 |
| G | **Centro de anuncios y eventos**: bienvenida, anuncios, próximos eventos, cumpleaños, cuenta atrás, reloj, temporizadores, presentación automática antes del culto, plantillas. | Media | Multimedia, plantillas, servicios |

**`1.0.0` (primera versión estable)** = Fase 1 completa + las ★ de la Fase 1.5 probadas en cultos reales
(propuesta: un mes de cultos sin fallos bloqueantes). El resto de la Fase 1.5 puede llegar en `1.x`.

### FASE 2 — Producción audiovisual (`1.x → 2.0.0`)

* **Modo Producción** (C2): todas las herramientas — fuentes, multimedia, cámaras, OBS, transiciones,
  configuración avanzada. Mismo motor y datos que el Modo Domingo.
* **Stage Display** (E): pantalla para músicos y predicadores (actual, siguiente, letra, referencia, reloj,
  temporizador, notas privadas, perfiles). Las notas privadas **nunca** llegan a la ventana pública.
* **Cámaras** USB/UVC y capturadoras HDMI (🔌), OBS Virtual Camera, fuentes de vídeo de red.
* **OBS** mediante OBS WebSocket v5 (escenas, fuentes cuando sea compatible) — local, sin Internet.
* **NDI** (📜🔌) respetando el SDK y su licencia, en proceso aislado.
* Cambio entre cámaras y fuentes, fondos y capas, transiciones, controles avanzados.
* **Registro de actividad** (L): qué se modificó o eliminó y cuándo (y quién, si algún día hay varios usuarios),
  consultable sin afectar al rendimiento.
* El sistema de actualizaciones sigue siendo compatible con los nuevos módulos y recursos.

Regla: ninguna integración se simula; cada una se prueba con dispositivos o entornos reales.

### FASE 3 — Automatización e inteligencia (futuro, **APLAZADA**)

**No se desarrollan ni se priorizan ahora.** No se añaden dependencias, costes ni complejidad por ellas.
Cuando llegue el momento se estudiarán como **módulos independientes**:

* **JARVIS**: asistente por voz, palabra de activación, reconocimiento de órdenes, IA, automatización por voz.
* ~~**GOD'S FAM Remote**~~ → adelantado el 22-12-2026 como **GOD'S FAM SUNDAY** (control desde el navegador por red local, sin app).
* **Subtítulos en directo**: reconocimiento del habla, transcripción de predicaciones, traducción en tiempo real.
* Automatizaciones avanzadas.

---

## 4. Correspondencia con el máster anterior

| Máster anterior | Ahora |
|---|---|
| Fase 1 Fundamentos | Fase 0 (+ instalador y copias en Fase 1) |
| Fase 2 Proyección | Fase 1 |
| Fase 3 Multimedia | Multimedia básica y fondos → Fase 1; transiciones y presentaciones avanzadas → Fase 1.5 (importación) / Fase 2 |
| Fase 4 Directo | Reloj, cuenta atrás, alertas → Fase 1.5 (centro de anuncios); cámaras y audio → Fase 2 |
| Fase 5 Integraciones | Fase 2 (OBS, NDI, Stage Display) |
| Fase 6 Estabilización | Restauración de copias e instalador → Fase 1; actualizaciones → Fase 1.5; `1.0.0` al cerrar la 1.5 ★ |

## 5. Criterio de desarrollo (resumen)

1. No empezar funciones nuevas de forma indiscriminada ni desviar el trabajo de la versión actual.
2. No tocar código solo para «incorporar» una función al máster.
3. Preparar ahora solo lo que evita rehacer después, explicando qué y por qué (`ARCHITECTURE.md` §8).
4. Sin dependencias innecesarias.
5. Documentación siempre al día (`CLAUDE.md`, `TODO.md`, `CHANGELOG.md`, este archivo).
6. Respetar lo que ya funciona y evitar regresiones (pruebas antes de dar nada por hecho).
