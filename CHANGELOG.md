# Registro de cambios

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/). Versionado [semántico](https://semver.org/lang/es/).

## [Sin publicar]

### Cambiado
- Interfaz con aspecto sólido de programa de escritorio: paneles pegados separados por juntas finas, esquinas rectas, filas densas, pestañas clásicas en la biblioteca y en los diálogos, botones y menús como los de Windows, barra de herramientas con iconos grandes y los controles de directo agrupados a la derecha (el botón Logo muestra el logotipo).
- El color solo transmite significado (azul = preparado, rojo = en directo y marca); el monitor «En directo» se ve atenuado mientras no se proyecta; lo pendiente aparece atenuado y los textos ya no mencionan fases internas.
- Documentación: máster actualizado (`ROADMAP.md`), versiones y actualizaciones (`docs/VERSIONES-Y-ACTUALIZACIONES.md`) y skills de Claude Code en `.claude/`.

## [0.1.0] — 2026-12-21 · Fase 1: Fundamentos

### Añadido
- Proyecto Electron 45 + React 19 + TypeScript + Vite (electron-vite).
- Ventana principal con barra de título propia, menús (Archivo, Editar, Ver, Insertar, Herramientas, Configuración, Ayuda), nombre del servicio, indicador de conexión y versión.
- Distribución de paneles redimensionables que recuerdan su tamaño: Servicio · Preparado · En directo · Biblioteca.
- Base de datos SQLite integrada (`node:sqlite`, sin módulos nativos) con migraciones versionadas, búsqueda FTS5 sin acentos y comprobación de integridad al iniciar.
- Copias de seguridad automáticas al iniciar (se conservan las 10 últimas) y manuales; copia previa a cada migración.
- Biblioteca de canciones: crear, editar, eliminar, buscar, favoritas, etiquetas y notas privadas.
- Servicios: servicio actual automático, renombrar, abrir anteriores, duplicar, eliminar; añadir, reordenar arrastrando, duplicar y quitar elementos.
- Configuración validada: pantalla de proyección y de escenario, copias, actualizaciones (opcional) y fuentes de proyección (Tahoma por defecto).
- Detección de monitores y aviso al conectar o desconectar uno.
- Seguridad: aislamiento de contexto, sandbox, sin Node en la interfaz, lista cerrada de canales IPC validados con zod, CSP estricta y bloqueo de navegación.
- Modo offline real: se bloquean las peticiones a Internet desde la interfaz y se desactiva el tráfico de fondo de Chromium.
- Registro de errores con rotación; módulos aislados con ErrorBoundary; recarga automática si la ventana se bloquea.
- Identidad visual con el logotipo oficial y borde blanco redondeado; icono de Windows con variante simplificada para 16–32 px.
- Interfaz en Arial, gris carbón (no negro).
- Versión portable para Windows x64 (ZIP). Instalador NSIS configurado; se compila en Windows con GitHub Actions.
- 14 pruebas unitarias y 13 pruebas de extremo a extremo sobre la app real.
