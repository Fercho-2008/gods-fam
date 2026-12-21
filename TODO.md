# TODO — estado real de cada función

✅ Implementada y probada · 🟡 Parcial · ⏳ Pendiente · 🔌 Requiere hardware · 📜 Requiere licencia · ❔ No probada

## Fase 1 — Fundamentos

| Función | Estado | Cómo se probó |
|---|---|---|
| Arranque de la app (Electron + React + TS) | ✅ | e2e: arranque real con Playwright (Linux/Xvfb) |
| Arranque en Windows 10/11 | ❔ | El instalador se compila en Linux; **falta abrirlo en un PC con Windows** |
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
| Instalador Windows (NSIS x64) | 🟡 | Se genera; **sin instalar todavía en Windows**; sin firma de código |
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

## Pendiente de decisión del usuario
- Repositorio de GitHub donde guardar el código y publicar versiones
- Traducciones bíblicas a usar y su licencia
