# GOD'S FAM — Hoja de ruta

Versionado semántico: `0.x` = desarrollo, `1.0.0` = primera versión estable para usar en el culto.

Estados que se usan en todo el proyecto:

* ✅ **Implementada y probada**
* 🟡 **Implementada parcialmente**
* ⏳ **Pendiente**
* 🔌 **Requiere hardware** (programada, falta probarla con el equipo real)
* 📜 **Requiere licencia**
* ❔ **No probada**

---

## Fase 1 — Fundamentos (`0.1.x`)

**Objetivo:** un programa de escritorio que arranca sin Internet, con la interfaz principal, base de datos y configuración funcionando de verdad.

Criterios de aceptación:

1. La app arranca con `npm run dev` y con la versión empaquetada, sin conexión.
2. Ventana principal con la distribución de paneles definitiva, redimensionable y que recuerda tamaños.
3. Barra de menús propia (Archivo, Editar, Ver, Insertar, Herramientas, Configuración, Ayuda), nombre del servicio, indicador de conexión y versión.
4. Base de datos SQLite creada en la carpeta de datos, con migraciones versionadas.
5. Copia de seguridad automática al iniciar y manual desde el menú.
6. Comprobación de integridad al iniciar.
7. Configuración persistente y validada (incluida la elección de pantallas).
8. Detección de monitores conectados.
9. Biblioteca de canciones mínima conectada a la base de datos (listar, buscar sin acentos, crear, borrar, favorito) para demostrar todo el circuito.
10. Servicio actual guardado en la base de datos (añadir, reordenar, duplicar, quitar).
11. IPC seguro y validado; renderer sin acceso a Node.
12. Registro de errores en archivo.
13. Pruebas unitarias de base de datos y una prueba de arranque real de Electron.
14. Primera compilación para Windows x64.

## Fase 2 — Proyección (`0.2.x`)

Editor completo de canciones (estrofas, coros, puentes, orden de interpretación, repeticiones, notas privadas), editor de diapositivas, Biblia offline (importar paquetes, búsqueda por referencia y por palabras, rangos, favoritos, recientes), plantillas de texto, fondos básicos, **ventana de proyección** en el monitor elegido, preparado/directo, negro/blanco/logo, atajos.

Aceptación: proyectar un culto de canciones y versículos de principio a fin en una segunda pantalla real.

## Fase 3 — Multimedia (`0.3.x`)

Biblioteca de imágenes y vídeos (archivos por referencia, miniaturas, archivos perdidos), reproducción en la salida con controles, audio, bucle, fondos de vídeo, transiciones, presentaciones (PDF e imágenes; PowerPoint mediante exportación a PDF/imágenes).

Aceptación: vídeo 1080p H.264 fluido en el PC de referencia sin bloquear la interfaz.

## Fase 4 — Directo (`0.4.x`)

Cámaras (USB, capturadoras HDMI, UVC, OBS Virtual Camera), captura de pantalla/ventana, resolución y FPS, alertas con plantillas, reloj, cronómetro, cuenta atrás, control de audio.

Aceptación: cambiar entre cámara, letra y vídeo en directo con el equipo real.

## Fase 5 — Integraciones (`0.5.x`)

OBS WebSocket (escenas, fuentes, enviar texto de diapositiva), salida gráfica para OBS, NDI (enviar/recibir — 📜🔌), pantalla de escenario (actual, siguiente, notas, reloj).

Aceptación: prueba real con OBS y NDI en red local.

## Fase 6 — Estabilización (`0.9.x → 1.0.0`)

Pruebas, rendimiento, auditoría de seguridad, restauración de copias, actualizaciones opcionales con electron-updater + GitHub Releases, instalador definitivo firmado, documentación de usuario.

Aceptación: un mes de cultos reales sin fallos bloqueantes → `1.0.0`.
