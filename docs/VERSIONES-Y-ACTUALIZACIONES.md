# GOD'S FAM — Versiones, publicación y actualizaciones (GOD'S FAM UPDATE)

Parte del máster (`ROADMAP.md`). **Requisito fundamental:** GOD'S FAM debe poder evolucionar durante años sin que el
usuario reinstale cada versión, y **sin perder nunca sus datos**. La estabilidad y los datos van antes que la comodidad.

Estado a 22-12-2026: **GOD'S FAM UPDATE implementado y probado** con pruebas automáticas y una prueba real en Windows 10 con
instaladores NSIS de prueba (instalar, actualizar, volver atrás, desinstalar; ver §9). **Falta activarlo de verdad:** guardar la clave privada en GitHub y publicar la
primera Release (§6). Hasta entonces el programa busca y no encuentra nada (sin molestar).

---

## 1. Cómo está construido (comprobado en el código)

| Pieza | Dónde |
|---|---|
| Electron 45 + electron-builder 26, instalador **NSIS** por usuario (sin permisos de administrador) | `electron-builder.yml` |
| Datos del usuario **fuera** del programa: `%APPDATA%\GodsFam` (BD, copias, medios, Biblias, registro, `updates`) | `src/main/paths.ts` |
| Programa instalado en `%LOCALAPPDATA%\Programs\GOD'S FAM` (o la carpeta elegida) | NSIS |
| Versión incrustada al compilar desde `package.json` | `src/main/version.ts` |
| Migraciones SQLite numeradas, en transacción, copia verificada antes de migrar, registro en `schema_history` | `src/database/migrations.ts`, `index.ts` |
| Actualizador (busca, descarga, verifica, instala, historial, vuelta atrás) | `src/main/update/updater.ts` |
| Reglas puras (versiones, canales, manifiesto) | `src/shared/update.ts` |
| Claves públicas de firma | `src/main/update/keys.ts` |
| Pantalla «Actualizaciones» en Ajustes, aviso discreto e indicador en la barra de estado | `modules/settings/UpdateSettings.tsx`, `components/UpdateNotice.tsx` |
| Pregunta al desinstalar si borrar los datos (nunca en una actualización) | `build/installer.nsh` |
| Preparar y firmar una versión | `scripts/publicar-version.mjs`, `.github/workflows/release.yml` |

**Por qué no electron-updater:** sin un certificado de firma de código (de pago) solo comprueba que el archivo coincide
con un `latest.yml` servido desde el mismo sitio, es decir, **no comprueba quién lo publicó**. GOD'S FAM UPDATE usa una
firma **Ed25519** propia (incluida en Node, sin dependencias nuevas): cada versión lleva un manifiesto firmado con la clave
privada del responsable y el programa solo acepta lo que valida su clave pública. La instalación la sigue haciendo el
mismo instalador NSIS de electron-builder (que ya sabe actualizar encima conservando la carpeta y los datos).

## 2. Seguridad

* **Autenticidad:** `gods-fam-update.json` + `gods-fam-update.json.sig` (Ed25519). Sin firma válida → se descarta.
* **Integridad:** el manifiesto firmado trae el tamaño y el **SHA-256** del instalador. Se comprueba al terminar la descarga
  y **otra vez justo antes de ejecutarlo**. Archivo distinto → se borra y no se instala.
* **Origen:** la dirección de descarga la construye el programa (`github.com/Fercho-2008/gods-fam/releases/download/vX.Y.Z/…`);
  nunca se usa una URL que venga en el manifiesto. Solo se aceptan respuestas de `github.com` y sus servidores de archivos.
* **Canales:** una versión de prueba (`channel: beta` o con guion, `1.2.0-beta.1`) **nunca** llega a una instalación estable;
  la regla va dentro de lo firmado.
* **Nada de credenciales en el programa:** solo claves públicas. La clave privada vive fuera del repositorio y en el
  secreto `GF_UPDATE_KEY` de GitHub. El repositorio es público y las Releases se descargan sin token.
* Todo en el **proceso principal**; las ventanas siguen sin acceso a Internet (`security.ts`).
* Variable `GODSFAM_UPDATE_FEED` (solo `http://127.0.0.1:…`): servidor local para pruebas. La firma sigue siendo obligatoria.
* **Limitación conocida:** sin certificado de firma de código, Windows SmartScreen puede avisar al instalar la primera vez
  («Más información → Ejecutar de todos modos»). Las actualizaciones desde el programa no pasan por ese aviso. Un certificado
  tiene coste anual: decisión del usuario.

## 3. Cómo se actualiza GOD'S FAM (lo que ve el usuario)

1. Si «Buscar versiones nuevas automáticamente» está activado (por defecto en instalaciones nuevas): 45 s después de abrir y
   cada 12 h, **nunca mientras se proyecta**. Sin Internet no pasa nada.
2. Si hay versión nueva: tarjeta pequeña abajo a la derecha (una sola vez por versión) con número, fecha, novedades y
   tamaño → «Descargar» o «Más tarde», e indicador en la barra de estado.
3. Ajustes → Actualizaciones: progreso de la descarga (se puede pausar; si se corta, sigue donde se quedó), «Descargada y
   comprobada», **«Instalar y reiniciar»** (pide confirmación). No se puede descargar ni instalar con la proyección abierta.
4. Al instalar: **copia de seguridad verificada** `pre-actualizacion-X.Y.Z` (protegida, nunca se borra sola) → registro →
   instalador en silencio → GOD'S FAM se cierra y vuelve a abrirse solo con la versión nueva → migraciones con su propia copia →
   a los 15 s de arrancar bien, la actualización queda «correcta» en el historial.
5. La versión **portable (ZIP)** no se actualiza sola: el botón abre el instalador normal (los datos se conservan).
6. En el modo desarrollo (`npm run dev`, o el acceso directo que hace `git pull`) no se instala nada: ahí se actualiza con git.

## 4. Recuperación y vuelta atrás

* **Arranques fallidos:** si la versión nueva no llega a arrancar bien dos veces seguidas, o no puede abrir la base de datos,
  aparece una ventana que ofrece **volver a la versión anterior** (nunca se hace sin preguntar).
* **Volver a la versión anterior** (Ajustes → Actualizaciones): usa el instalador guardado de esa versión (se guardan los dos
  últimos en `updates\installers`) o lo descarga firmado de su Release.
  * Si la versión anterior puede abrir la base de datos actual (mismo esquema), **no se toca ningún dato**.
  * Si no (la nueva migró la base de datos), se restaura la copia `pre-actualizacion-…`. Antes se informa de cuántas canciones
    y servicios se cambiaron después de actualizar y se pide confirmar; la base de datos actual se guarda en una copia
    protegida `antes-de-restaurar`, así nada se pierde del todo.
* **Restaurar cualquier copia:** Ajustes → Copias de seguridad → «Restaurar…» (mismo aviso y misma copia previa).
* La reapertura tras instalar la hace un cmd oculto que espera al instalador y abre el mismo GodsFam.exe (el «--force-run»
  del instalador usa el acceso directo del menú Inicio, que en una actualización silenciosa puede no existir: fallaba en la prueba real).
* Si algo falla: el mensaje dice qué ha pasado y qué hacer; los datos están en `%APPDATA%\GodsFam`.

## 5. Base de datos

* Antes de migrar: copia `pre-migracion-vN` verificada (`quick_check`); si la copia falla, **no se migra**.
* Cada migración en su transacción; se registra en `schema_history` (versión, nombre, versión del programa, fecha y copia).
* Al terminar se comprueba la integridad y que el esquema es el esperado; si no, error claro con la copia a restaurar.
* Una base de datos de una versión más nueva no se toca: mensaje con las dos salidas (instalar la versión nueva o restaurar).
* **Regla:** dentro de una misma versión MAJOR las migraciones solo añaden (tablas, columnas con valor por defecto, índices).

## 6. Activarlo y publicar una versión

**Una sola vez (lo hace el responsable, no Claude: son credenciales):**
1. La clave privada está en `C:\Users\82sev\Desktop\APP\claves-gods-fam\gods-fam-update-privada.pem`.
   **Haz una copia de seguridad de ese archivo** (USB, gestor de contraseñas). Si se pierde, las instalaciones existentes no
   aceptarán versiones firmadas con otra clave hasta que se publique una versión puente.
2. GitHub → repositorio → Settings → Secrets and variables → Actions → *New repository secret*:
   nombre `GF_UPDATE_KEY`, valor = el contenido completo del `.pem`.

**Cada versión:**
1. Todo en verde (typecheck, unitarias, build, e2e) y, para una estable, probada en el PC de la iglesia.
2. Subir la versión en `package.json` (`0.2.1`, o `0.3.0-beta.1` para el canal de pruebas) y escribir sus novedades en
   `CHANGELOG.md` (secciones «Añadido», «Cambiado», «Corregido», «Problemas conocidos»).
3. `git commit`, `git tag v0.2.1`, `git push --tags`.
4. GitHub Actions (`release.yml`) compila y prueba en Windows, genera el instalador, firma el manifiesto y crea la Release
   **como borrador**. Revisarla y pulsar **Publish release**. Desde ese momento las instalaciones la ven.
   (A mano: `npx electron-builder --win --x64` y `GF_UPDATE_KEY_FILE=… node scripts/publicar-version.mjs`, y subir los tres
   archivos a una Release `vX.Y.Z`.)

**Infraestructura:** GitHub Releases del repositorio público, sin coste hoy. No está garantizado para siempre; si cambiara,
basta con publicar en otro sitio y añadir su dominio a `ALLOWED_HOSTS` en una versión (la firma no depende del alojamiento).

## 7. Versiones

`MAJOR.MINOR.PATCH`: 1.0.0 primera estable · 1.1.0 funciones nuevas · 1.1.1 correcciones · 2.0.0 cambio importante.
Versión actual: **0.2.0** (primera con GOD'S FAM UPDATE). La versión se ve en Ajustes → Actualizaciones y en «Acerca de».
Historial de versiones instaladas: Ajustes → Actualizaciones → Historial (y «Exportar informe técnico», sin datos personales).

## 8. Módulos (CHECK, SUNDAY, INSIGHT, MOTION…)

Hoy **todos los módulos van dentro del programa** y se actualizan con él: es lo más seguro (un único paquete firmado,
compatibilidad garantizada). **No hay plugins descargables** ni se ejecuta código que no venga en una versión firmada.
Preparado para más adelante: **paquetes de datos firmados** (p. ej. temas nuevos de INSIGHT, `INSIGHT_PACKS`) con el mismo
esquema manifiesto + firma, porque son datos y no código. Cualquier cambio que toque el núcleo se publica como versión.

## 9. Pruebas

| # | Prueba | Cómo | Estado |
|---|---|---|---|
| 1, 9, 16 | Primera instalación, instalación correcta, encima de una versión anterior | Windows 10 real, instaladores de prueba 0.2.0 → 0.2.1 | ✅ |
| 2, 3 | Buscar · sin versiones nuevas | unitarias + e2e | ✅ |
| 4 | Descarga correcta | unitarias | ✅ |
| 5 | Descarga interrumpida (continúa con Range) | unitarias | ✅ |
| 6, 18 | Sin Internet | unitarias (servidor inaccesible) | ✅ |
| 7 | Paquete corrupto / cambiado tras descargar | unitarias | ✅ |
| 8 | Firma incorrecta / manifiesto modificado / sin firma | unitarias | ✅ |
| 10 | Error durante la instalación (no terminada → «fallido», datos intactos; copia previa fallida → no se instala) | unitarias | ✅ |
| 11–13 | Conservación de canciones, servicios y ajustes | Windows 10 real | ✅ |
| 14 | Migración SQLite registrada y sin repetirse | unitarias | ✅ |
| 15 | Volver a la versión anterior (sin y con restauración) | Windows 10 real (sin restaurar) · unitarias (con restauración) | ✅ |
| 17 | Desinstalar conservando los datos | Windows 10 real (silenciosa) · la pregunta al desinstalar a mano ❔ | 🟡 |
| 19 | Windows 10 y 11 | Windows 10 ✅ · Windows 11 ❔ | 🟡 |
| 20 | Ordenador limpio | ❔ pendiente (otro PC o máquina virtual) | ⏳ |
