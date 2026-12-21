# GOD'S FAM — Arquitectura

> One family. One purpose. One worship.

Documento vivo. Describe **cómo está construido** GOD'S FAM y **por qué**. Se actualiza en cada fase.

---

## 1. Análisis del entorno (Fase 1, diciembre 2026)

| Elemento | Entorno de desarrollo (nube, Linux) | Destino (iglesia Maranatha) |
|---|---|---|
| SO | Ubuntu 24.04 x64 | Windows 10 / 11 x64 |
| Node.js | 22.23 (herramientas) | — (va dentro de Electron) |
| Electron | 45.8.2 (Chromium + **Node 24.24**) | igual |
| SQLite | 3.54.1 vía `node:sqlite`, con **FTS5** | igual |
| Hardware de referencia | — | i7-6700K, 16 GB, GeForce 940M |
| Pantallas reales, cámaras, OBS, NDI | **no disponibles** | disponibles |

Consecuencias:

* Todo lo que depende de hardware (segunda pantalla real, cámaras Canon, capturadoras, NDI, OBS) se programa aquí pero **solo se puede dar por probado en el PC de la iglesia**. En el estado de cada función se indica “Requiere hardware”.
* La compilación para Windows se hace desde Linux con electron-builder. La firma de código y la prueba del instalador se hacen en Windows.

## 2. Decisiones técnicas

| Decisión | Elección | Motivo |
|---|---|---|
| Escritorio | **Electron 45** | Multipantalla (`screen`), ventanas independientes por salida, Chromium con decodificación de vídeo por GPU, cámaras vía `getUserMedia`, ecosistema de actualizaciones probado. |
| Interfaz | **React 19 + TypeScript** | Componentes por módulo y tipado fuerte del contrato IPC. |
| Empaquetado de código | **electron-vite** (Vite 8) | Un solo config para main / preload / renderer, recarga en caliente. |
| Base de datos | **SQLite con `node:sqlite` (integrado en Electron)** | **No necesita módulos nativos**: nada que compilar con Visual Studio, ni reconstruir por cada versión de Electron, ni romper la compilación cruzada para Windows. Incluye FTS5 (búsqueda sin acentos) y `VACUUM INTO` (copias en caliente). Riesgo: la API está marcada como “release candidate” en Node 24. **Mitigación:** todo el acceso pasa por `src/database/db.ts`; cambiar a `better-sqlite3` afectaría solo a ese archivo. |
| Paneles redimensionables | `react-resizable-panels` 4 | Pequeño, sin dependencias, guarda tamaños. |
| Iconos | `lucide-react` | Licencia ISC, se incluyen solo los iconos usados. |
| Validación IPC | `zod` 4 | Valida **en el proceso principal** cada mensaje del renderer. |
| Registro de errores | propio (`src/main/logger.ts`) | 60 líneas, sin dependencia, rotación de archivos. |
| Instalador | electron-builder → NSIS x64 | Estándar en Windows; permite elegir carpeta y crea accesos directos. |
| Actualizaciones | electron-updater + GitHub Releases (Fase 6) | Opcional, nunca obligatorio; la app nunca espera al servidor. |
| Vídeo | `<video>` HTML5 (Chromium) | H.264/AAC en MP4, VP8/VP9/AV1 en WebM/MKV con aceleración. FFmpeg (opcional, Fase 3) solo para generar miniaturas y convertir formatos que Chromium no reproduce (AVI, algunos MOV). |
| NDI | SDK oficial de NDI mediante un módulo nativo (Fase 5) | Requiere aceptar la licencia del SDK de NDI; se aísla para que un fallo no cierre la app. |
| OBS | `obs-websocket` v5 (incluido en OBS 28+) por `ws://localhost:4455` | Conexión local, sin Internet. |

## 3. Procesos y seguridad

```
┌───────────────────────── Proceso principal (Node) ─────────────────────────┐
│ app lifecycle · ventanas · base de datos · archivos · copias · registro   │
│ IPC con validación (zod) · pantallas (screen) · OBS/NDI (fases 5)          │
└───────▲───────────────────────────▲──────────────────────────▲─────────────┘
        │ contextBridge (preload)    │                          │
┌───────┴────────┐        ┌──────────┴─────────┐     ┌──────────┴─────────┐
│ Ventana control│        │ Ventana proyección │     │ Ventana escenario  │
│ (React)        │        │ (Fase 2)           │     │ (Fase 5)           │
└────────────────┘        └────────────────────┘     └────────────────────┘
```

* `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true` en todas las ventanas.
* El renderer **solo** ve `window.gf` (definido en `src/preload/index.ts`), con una lista cerrada de canales.
* Cada canal IPC tiene un esquema zod en `src/shared/ipc.ts`; el proceso principal rechaza cualquier dato que no lo cumpla.
* Content-Security-Policy estricta: solo recursos locales (`'self'`, `file:`, `blob:`, `data:` para imágenes/medios). Se bloquea la navegación a otras páginas y la apertura de ventanas no previstas.
* **Modo offline garantizado:** en producción toda petición `http(s)` desde las ventanas se bloquea y se registra (`src/main/security.ts`). Las funciones opcionales que usen Internet (actualizaciones, descargas) irán por el proceso principal y siempre con tiempo límite y sin bloquear la interfaz.
* Una sola instancia de la aplicación (`requestSingleInstanceLock`).
* Errores no capturados → registro + aviso; el renderer tiene `ErrorBoundary` por módulo para que un fallo no tumbe toda la ventana.

## 4. Datos

Carpeta de datos: `%APPDATA%\GodsFam\` (sin apóstrofo en la ruta, a propósito).

```
GodsFam/
├── data/godsfam.db        ← SQLite (WAL)
├── backups/               ← copias automáticas al iniciar (se guardan las 10 últimas) y manuales
├── logs/                  ← main.log (rota a 2 MB, 5 archivos)
├── media/                 ← (Fase 3) copia opcional de medios importados
├── bibles/                ← (Fase 2) paquetes de Biblia importados
└── settings.lock          ← reservado
```

* Los vídeos e imágenes **no** se guardan dentro de SQLite: se guarda la ruta y una huella (tamaño + fecha), para detectar archivos perdidos o movidos.
* **Migraciones** numeradas en `src/database/migrations.ts`, aplicadas dentro de una transacción. Antes de migrar se hace copia de seguridad. Nunca se borran datos en una migración sin copia previa.
* Al iniciar: `PRAGMA integrity_check` (rápido) → si falla, se avisa y se ofrece restaurar la última copia.

### Esquema v1

* `settings(key, value JSON)` — configuración validada con zod y valores por defecto.
* `folders(id, kind, name, parent_id)` — carpetas para cualquier biblioteca.
* `songs(id, title, author, copyright, ccli, lyrics, tags, notes, folder_id, favorite, created_at, updated_at)` + `songs_fts` (FTS5, sin acentos, sincronizada con triggers).
* `services(id, name, date, notes, created_at, updated_at)`.
* `service_items(id, service_id, position, kind, ref_id, title, data JSON)`.

## 5. Estructura de carpetas

```
gods-fam/
├── electron.vite.config.ts · electron-builder.yml · tsconfig.json · vitest.config.ts
├── build/                       ← icono y recursos del instalador
├── resources/                   ← recursos que se copian junto al programa
├── src/
│   ├── shared/                  ← tipos y contrato IPC (lo usan los 3 procesos)
│   ├── main/                    ← proceso principal
│   │   ├── index.ts             ← arranque
│   │   ├── paths.ts · logger.ts · security.ts · displays.ts
│   │   ├── windows/             ← creación de ventanas
│   │   └── ipc/                 ← registro de manejadores IPC
│   ├── database/                ← db.ts, migrations.ts, backup.ts, repositories/
│   ├── preload/                 ← puente seguro
│   └── renderer/
│       ├── index.html · main.tsx · App.tsx
│       ├── components/          ← piezas de interfaz reutilizables
│       ├── layout/              ← barra de menús, barra de herramientas, estado
│       ├── modules/             ← songs/ bible/ presentations/ media/ backgrounds/
│       │                           cameras/ alerts/ services/ obs/ ndi/ stage/ settings/
│       ├── hooks/ · utils/
│       └── styles/
├── tests/
│   ├── unit/                    ← Vitest (base de datos, migraciones, repositorios)
│   └── e2e/                     ← arranque real de Electron con Playwright
└── docs/                        ← manuales
```

## 6. Interfaz principal

Distribución familiar para quien viene de EasyWorship, con identidad propia:

```
┌ Logo · Archivo Editar Ver Insertar Herramientas Configuración Ayuda · Servicio actual · ● Sin conexión · v0.1.0 ┐
├ Barra de herramientas: Nuevo · Guardar · Proyección ON/OFF · Negro · Blanco · Logo · Alertas …              ┤
├──────────────┬──────────────────────────────┬──────────────────────────────┤
│ SERVICIO     │ PREPARADO (vista previa)     │ EN DIRECTO                   │
│ lista del    │ monitor + diapositivas       │ monitor + diapositivas       │
│ culto        │ actual / siguiente           │ controles de directo         │
├──────────────┴──────────────────────────────┴──────────────────────────────┤
│ BIBLIOTECA: Canciones │ Biblia │ Presentaciones │ Imágenes │ Vídeos │ Fondos │ Cámaras │ Alertas │
│ [pestañas]   [buscador · filtros · carpetas · favoritos]   [detalle / editor]          │
├ Estado: base de datos · pantallas detectadas · salida · reloj ─────────────────────────┤
```

Todos los separadores son redimensionables y los tamaños se recuerdan.

Identidad: **logotipo oficial de GOD'S FAM proporcionado por la iglesia** (corona de espinas y corazón en blanco sobre rojo, “I'M PART OF GOD'S FAM”). Original en `build/brand/logo-original.webp`.

* `build/icon.ico`: 256/128/64/48 px con el logotipo completo; 32/24/16 px con una **variante simplificada** (solo corona y corazón, trazos engrosados), porque el texto no se lee a esos tamaños.
* `build/icon.png` (1024 px), `resources/icon.png` (ventana), `src/renderer/assets/` (interfaz).

Paleta: fondo grafito `#0E1013`, paneles `#161A1F`, **rojo de marca** `#B30D0C` (botones principales e identidad), blanco `#F4F1EC`, preparado **azul** `#3D8BFD`, directo **rojo vivo** `#FF453A` con la etiqueta LIVE.

## 7. Riesgos técnicos

| Riesgo | Impacto | Mitigación |
|---|---|---|
| `node:sqlite` todavía en “release candidate” | medio | Capa única `db.ts`; pruebas unitarias del contrato; alternativa `better-sqlite3`. |
| Códecs: AVI/MKV/MOV con códecs no soportados por Chromium | medio | Detectar el error de reproducción y ofrecer conversión con FFmpeg (opcional, Fase 3). Documentar licencias (FFmpeg LGPL; H.264/AAC con patentes: usar la build de Chromium de Electron, que ya incluye decodificador propietario). |
| GeForce 940M (GPU modesta) | medio | Sin efectos pesados en la interfaz; vídeo con aceleración por hardware; un solo `<video>` activo por salida; las miniaturas de vídeo son imágenes, no vídeos. |
| Canon EOS 250D / XA40 / XA60 | alto | No transmiten vídeo por USB por sí solas como webcam estándar sin software o hardware. La forma fiable es **HDMI limpio → capturadora UVC (USB)**. La EOS 250D puede funcionar como webcam con el programa EOS Webcam Utility de Canon. GOD'S FAM solo verá lo que Windows exponga como cámara. |
| NDI | alto | SDK propietario; requiere módulo nativo y licencia. Se hará en proceso aislado y no se marcará como terminado sin una prueba real. |
| Desconexión de monitores en pleno culto | alto | Escuchar `display-removed`; mover la salida al monitor principal en ventana y avisar; recolocar al volver. |
| Compilar para Windows desde Linux | bajo | Sin módulos nativos en Fase 1–4. Para firma de código e icono incrustado se usará GitHub Actions con `windows-latest`. |
| Apóstrofo en “GOD'S FAM” en rutas | bajo | Carpeta de datos y ejecutable sin apóstrofo (`GodsFam`, `GodsFam.exe`); el nombre visible sí lo lleva. |
