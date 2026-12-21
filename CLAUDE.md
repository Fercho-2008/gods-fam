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
**Versión 0.1.0 — Fase 1 (Fundamentos): casi terminada.**
- ✅ 14 pruebas unitarias (BD, migraciones, ajustes, canciones, servicios, copias) · ✅ 13 pruebas e2e sobre Electron real.
- ✅ Interfaz principal (menús, barra de herramientas, Servicio/Preparado/En directo/Biblioteca, barra de estado),
  canciones (CRUD, búsqueda, favoritas, notas privadas), servicios (añadir, arrastrar, duplicar, quitar, abrir anteriores),
  configuración (pantallas, copias, fuentes Tahoma), copias de seguridad, modo offline.
- 🟡 Windows: **ZIP portable** `release/0.1.0/GodsFam-0.1.0-x64-portable.zip` (159 MB, `npm run dist:zip`) generado y revisado.
  Instalador NSIS **no se puede generar en este servidor**: Wine (64 y 32 bits) se cae (`Segmentation fault`) y deja
  un .exe falso de 317 KB → NO entregarlo. El instalador se hará en Windows real con `.github/workflows/windows.yml`.
- ❔ Nada probado aún en un Windows real. 🔌 Segunda pantalla real sin probar.
- Código en GitHub: **https://github.com/Fercho-2008/gods-fam** (rama `main`, PÚBLICO por decisión del usuario). Subir directo a `main`, sin pull requests.
  Al ser público: nunca subir Biblias .ewb, datos personales ni ZIPs.

## Siguiente
1. Terminar Fase 1: instalador válido, actualizar TODO.md/CHANGELOG, subir a GitHub (con permiso del usuario), entregar informe de fase.
2. Fase 2 — Proyección: ventana de salida en el monitor elegido, generador de diapositivas desde la letra,
   editor de canciones/diapositivas, Preparado→Directo, negro/blanco/logo, Biblia offline importable, plantillas (Tahoma), fondos.


## Biblias (en curso — pedido del usuario: «vamos con las biblias», con 8 archivos .ewb de EasyWorship)
- El usuario pasó: DHH, LBLA, NTV, NVI, NVIS (solo NT), PDT, RVR60, TLA (.ewb). Tienen copyright: **NUNCA subirlas al repositorio**;
  se importan en tiempo de ejecución desde los archivos del usuario a la BD local.
- Formato .ewb (descifrado y verificado): SQLite con tablas `header`, `books(book_info, verse_info)`, `streams` (texto zlib por libro).
  `verse_info` = registros de 8 bytes: u32 `(offset<<10|len)` desde el carácter 2 + u32 ref `0xFC000000|4*(v+256*c+65536*libro)`.
  Versículo vacío = agrupado con el anterior (→ `verse_to`). Código: `src/database/bible/ewb.ts`, `reference.ts`, `repositories/bibles.ts`, migración v2.
- ✅ 27 pruebas unitarias (incluye .ewb sintético en `tests/helpers/fakeEwb.ts`). Con las reales: `GF_EWB_DIR=<carpeta> npm test` → las 8 OK.
- Interpretación de «solo funcionen con un estilo en específico» (CONFIRMAR con el usuario): formato .ewb importado + un estilo visual fijo de Biblia (Tahoma).
- Falta: canales IPC + importar con diálogo, pestaña Biblia en la biblioteca, estilo de proyección.
- Pedidos pendientes del mismo mensaje: **editor de canciones con división en diapositivas** (como el Song Editor de EW) y
  **proyectar en otra pantalla** (ventana de salida en el monitor elegido).
- El usuario quiere conectar **su propio PC** como entorno de trabajo (Remote Control). Al cambiar: copiar el proyecto (sin node_modules)
  y las 8 .ewb a su PC, `npm install`, seguir desde aquí.

## Historial breve
- Antes de este proyecto se hizo un prototipo HTML de un solo archivo («Proyecta Studio», `/home/user/proyecta/Proyecta.html`)
  con cámaras, vídeos, Biblia importable y ventana de proyección. Sirve de referencia de ideas; GOD'S FAM es el proyecto real.
