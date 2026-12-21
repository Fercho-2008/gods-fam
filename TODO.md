# TODO — estado real de cada función

✅ Implementada y probada · 🟡 Parcial · ⏳ Pendiente · 🔌 Requiere hardware · 📜 Requiere licencia · ❔ No probada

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

## Siguiente: Fase 2 — Proyección
- [ ] Ventana de proyección en el monitor elegido (pantalla completa, recuperación si se desconecta)
- [ ] Generar diapositivas desde la letra (estrofas, coros, orden, repeticiones)
- [ ] Editor completo de canciones y de diapositivas
- [ ] Preparado → En directo, siguiente/anterior, negro, blanco, logo, atajos
- [ ] Biblia offline: formato de paquete, importador, búsqueda por referencia y palabras
- [ ] Plantillas de texto (Tahoma por defecto) y fondos básicos
- [ ] Carpetas y categorías; importar canciones (TXT, OpenLyrics…)
- [ ] Deshacer

Planificación completa por fases: `ROADMAP.md` (máster vigente). Fallos de protección de datos detectados (Fase 1):
- [ ] R1 La copia previa a una migración se borra sola tras 10 arranques (`prune()` solo protege las manuales)
- [ ] R2 Verificar la copia (integrity_check + versión) antes de migrar
- [ ] R3 Tabla `schema_history`
- [ ] R4 Restaurar copia desde la app
- [ ] R5 Mensaje claro si la base de datos es de una versión más nueva

## Pendiente de decisión del usuario
- Repositorio público (decisión actual) o privado: con privado, las actualizaciones automáticas necesitarían otro repositorio público para las Releases
- Firma de código del instalador (tiene coste anual; sin ella Windows avisa al instalar)
- Traducciones bíblicas a usar y su licencia (de momento solo en el PC del usuario, nunca en el repositorio)
