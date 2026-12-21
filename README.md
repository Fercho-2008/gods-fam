# GOD'S FAM

**One family. One purpose. One worship.**

Programa de proyección y realización audiovisual para iglesias, hecho para la Iglesia Maranatha.
Funciona **sin Internet**, en **Windows 10 y 11 (64 bits)**.

> Estado: **Fase 1 — Fundamentos** (versión 0.1.0). Todavía no proyecta en una segunda pantalla: eso llega en la Fase 2.
> Ver [ROADMAP.md](ROADMAP.md) y [TODO.md](TODO.md).

## Instalar (usuario)

**Versión portable (ahora):** descomprime `GodsFam-0.1.0-x64-portable.zip` en una carpeta (por ejemplo `C:\GodsFam`) y abre `GodsFam.exe`.

**Instalador (cuando esté el repositorio en GitHub):**

1. Ejecuta `GodsFam-Setup-<versión>-x64.exe`.
2. Windows SmartScreen puede avisar «Windows protegió su PC» porque el instalador todavía no está firmado. Pulsa **Más información → Ejecutar de todas formas**.
3. Elige la carpeta y termina. Se crea un acceso directo **GOD'S FAM** en el escritorio.

Tus datos se guardan en `%APPDATA%\GodsFam\`:

| Carpeta | Contenido |
|---|---|
| `data\godsfam.db` | Canciones, servicios y configuración |
| `backups\` | Copias de seguridad (una automática cada vez que abres el programa) |
| `logs\` | Registro de errores (útil si algo falla) |

Desinstalar el programa **no** borra tus datos.

## Cómo se usa (Fase 1)

* **Arriba:** Servicio (la lista del culto) · Preparado · En directo.
* **Abajo:** Biblioteca. Pestañas a la izquierda; hoy funciona **Canciones**.
* **Crear canción:** botón rojo «Nueva canción». Una línea en blanco separa diapositivas; `[Coro]`, `[Verso 1]` o `[Puente]` marcan secciones.
* **Añadir al servicio:** doble clic en la canción.
* **Ordenar el servicio:** arrastra los elementos.
* **Pantallas:** Configuración → Pantallas y salidas, para elegir el proyector.
* Todo se guarda solo. Atajos: **F1**.

Fuentes: la interfaz usa **Arial**; las canciones y los versículos se proyectan en **Tahoma** por defecto (se puede cambiar en Configuración → General).

## Desarrollo

Requisitos: Node.js 22 o superior y Git. En Windows no hace falta Visual Studio, porque no hay módulos nativos.

```bash
npm install
npm run dev          # abre la app con recarga en caliente
npm test             # pruebas unitarias (base de datos)
npm run build && npm run test:e2e   # prueba real de la app con Playwright
npm run typecheck
npm run dist:zip     # versión portable de Windows (también desde Linux)
npm run dist:win     # instalador de Windows (hacerlo en Windows)
```

En Linux sin pantalla: `xvfb-run -a npm run test:e2e`.

Documentación técnica: [ARCHITECTURE.md](ARCHITECTURE.md) · Cambios: [CHANGELOG.md](CHANGELOG.md)

## Licencias

Código propio de la Iglesia Maranatha (uso privado). Dependencias: Electron (MIT), React (MIT), zod (MIT),
react-resizable-panels (MIT), lucide-react (ISC). SQLite es de dominio público.
El logotipo de GOD'S FAM pertenece a la iglesia.
