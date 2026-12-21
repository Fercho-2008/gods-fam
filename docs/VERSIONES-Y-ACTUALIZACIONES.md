# GOD'S FAM — Versiones, publicación y actualizaciones

Parte del máster (`ROADMAP.md`). **Requisito fundamental:** GOD'S FAM debe poder evolucionar durante años sin que el
usuario desinstale y reinstale cada versión, y **sin perder nunca sus datos**. La estabilidad y la protección de los
datos tienen prioridad sobre la comodidad de actualizar.

Estado a 21-12-2026: análisis y planificación. **No hay código de actualizaciones todavía** (llega en la Fase 1.5).

---

## 1. Qué hay hoy (comprobado en el código)

| Pieza | Estado | Dónde |
|---|---|---|
| Datos del usuario fuera de la instalación (`%APPDATA%\GodsFam`) | ✅ | `src/main/paths.ts` |
| El desinstalador no borra los datos (`deleteAppDataOnUninstall: false`) | ✅ configurado · ❔ sin probar en Windows | `electron-builder.yml` |
| Migraciones SQLite numeradas, en transacción, prueba de migración fallida | ✅ | `src/database/migrations.ts` |
| Copia antes de migrar (`VACUUM INTO`) | ✅ | `src/database/index.ts` |
| Si la BD es de una versión más nueva, se avisa y no se toca | ✅ | `migrate()` |
| Versión incrustada al compilar | ✅ | `src/main/version.ts` |
| Ajuste «comprobar actualizaciones al iniciar» | 🟡 existe el ajuste, no hace nada aún | `SettingsDialog.tsx` |
| Instalador NSIS en GitHub Actions | 🟡 se genera; ❔ sin instalar en un PC real | `.github/workflows/windows.yml` |
| CHANGELOG | ✅ | `CHANGELOG.md` |
| electron-updater, GitHub Releases, `publish` | ⏳ (`publish: null`) | — |
| Restaurar una copia desde la app | ⏳ | — |

## 2. Huecos que pueden poner en riesgo los datos (arreglar en Fase 1, antes de publicar versiones)

* **R1 — La copia previa a una migración puede borrarse sola.** `prune()` conserva las 10 copias automáticas más
  recientes y solo protege las «manual». La copia `pre-migracion-vN` cuenta como automática: tras 10 arranques
  desaparece. Arreglo: protegerla igual que las manuales (o guardarla en `backups/migraciones/`).
* **R2 — La copia no se verifica.** Antes de migrar hay que abrir el archivo copiado, pasar `PRAGMA integrity_check`
  y comprobar su `user_version`; si falla, **no migrar** y avisar.
* **R3 — No queda registro de migraciones.** Añadir una tabla `schema_history(version, app_version, applied_at,
  backup_file)` (en una migración nueva) para saber desde qué versión venía cada BD y qué copia la protege.
* **R4 — No se puede restaurar desde la app.** Hace falta «Restaurar copia…» (cerrando la BD, guardando antes una
  copia de la actual, sustituyendo y reabriendo).
* **R5 — El aviso de «BD más nueva» bloquea el arranque.** Es correcto no tocarla, pero el mensaje debe explicar cómo
  volver: instalar la versión nueva o restaurar la copia previa a la migración.

## 3. Versionado semántico

`MAJOR.MINOR.PATCH` — MAJOR: cambios que pueden afectar a la compatibilidad · MINOR: funciones nuevas compatibles ·
PATCH: correcciones.

| Versión | Contenido previsto |
|---|---|
| 0.1.x | Fundamentos (Fase 0) — actual |
| 0.2.x | Biblia, editor de canciones y proyección (Fase 1) |
| 0.3.x–0.5.x | Autoajuste, multimedia básica, fondos, restaurar copias, instalador probado (Fase 1) |
| 0.6.x–0.9.x | Fase 1.5 ★: detector de errores, modo emergencia, actualizaciones, historial |
| **1.0.0** | Primera estable: tras cultos reales sin fallos bloqueantes |
| 1.x | Resto de Fase 1.5 y Fase 2 compatibles |
| 2.0.0 | Evolución importante (p. ej. si cambia el formato de datos de forma incompatible) |

Cada versión pública lleva en `CHANGELOG.md` y en la Release: número, fecha, novedades, correcciones, problemas
conocidos y requisitos.

**Regla de compatibilidad de datos:** dentro de una misma versión MAJOR las migraciones solo **añaden** (tablas,
columnas con valor por defecto, índices); no se borran ni renombran columnas. Así los datos de cualquier `1.x` se
abren en cualquier `1.y` posterior.

## 4. Sistema de actualizaciones (Fase 1.5)

* **electron-updater + GitHub Releases**, en el **proceso principal** (la interfaz sigue sin acceso a Internet).
* Solo funciona con la versión **instalada (NSIS)**; el ZIP portable no se actualiza solo (se avisa y se enlaza).
* Comprobación al iniciar (si está activada) y manual, con tiempo límite; sin conexión, **no pasa nada**: la app
  funciona igual y no muestra errores molestos.
* Notificación discreta en la barra de estado. Nunca una ventana que interrumpa.
* `autoDownload = false` y `autoInstallOnAppQuit = false`: el usuario decide descargar y decide instalar.
* **Nunca durante un culto**: si la proyección está activa o hay contenido en directo, el botón «Instalar» se
  desactiva con el motivo; se puede posponer indefinidamente.
* Integridad: electron-updater comprueba el SHA-512 del instalador frente a `latest.yml`; una descarga incompleta o
  alterada se descarta. Con firma de código, además verifica el editor.
* Antes de instalar: copia de seguridad manual automática (`pre-actualizacion-<versión>`, protegida como las manuales).
* Tras actualizar: la app arranca, migra con copia verificada (R1–R3) y muestra «Novedades de la versión».
* Registro de actualizaciones instaladas en `schema_history`/registro de la app.

### Apartado «Actualizaciones» en Configuración

Versión instalada · Buscar actualizaciones · Comprobar automáticamente (sí/no) · Novedades · Descargar · Instalar
ahora / al cerrar / más tarde · Historial de versiones · (opcional) Recibir versiones beta.

## 5. Rollback (volver a una versión anterior)

**No se promete reversión automática.** electron-updater no baja de versión por sí mismo y una BD ya migrada no se
abre en una versión antigua. Procedimiento manual documentado:
1. Instalar el instalador de la versión anterior (desde Releases).
2. Restaurar la copia `pre-migracion-…` o `pre-actualizacion-…` desde «Restaurar copia…».
Lo que se haya creado después de actualizar se perdería en la BD restaurada; por eso se guarda también la BD actual
antes de restaurar.

## 6. Flujo de desarrollo y publicación

| Nivel | Qué es | Dónde |
|---|---|---|
| 1. Desarrollo | Commits en `main` | GitHub |
| 2. Build interna | Instalador de cada push (CI) | Artefacto de GitHub Actions (30 días) — solo pruebas |
| 3. Beta | Release marcada como *pre-release* (`v0.6.0-beta.1`) | GitHub Releases; solo la reciben quienes activen «beta» |
| 4. Estable | Release normal (`v1.0.0`) | GitHub Releases; la reciben todos |

**Una compilación correcta no es una versión lista.** Procedimiento para publicar:
1. Batería completa en verde (typecheck, unitarias, build, e2e) en Linux y en el CI de Windows.
2. Instalar la build interna en un PC con Windows, **encima de la versión anterior con datos reales copiados**,
   y comprobar que canciones, servicios, Biblias y ajustes siguen ahí (skill `gods-fam-qa`).
3. Probar en el PC de la iglesia con el proyector (🔌) antes de una estable.
4. Subir la versión en `package.json`, completar `CHANGELOG.md`, commit, etiqueta `vX.Y.Z`.
5. El CI construye el instalador y crea la Release **como borrador**; se revisa y se publica a mano.

## 7. Conflictos y decisiones pendientes del usuario

* **Repositorio público o privado.** El máster de actualizaciones pide repositorio privado durante el desarrollo, pero
  `CLAUDE.md` recoge la decisión expresa del usuario de hacerlo **público**. Se mantiene público hasta que el usuario
  diga lo contrario. Importante: con un repositorio **privado**, electron-updater solo puede descargar
  Releases incrustando un token en la app (inseguro: cualquiera lo extrae). Alternativas si se vuelve privado:
  un segundo repositorio público solo para Releases, o mantener público el actual.
* **Firma de código.** Sin certificado, Windows SmartScreen avisa al instalar y electron-updater solo puede verificar el
  SHA-512 (no el editor). Un certificado tiene coste anual: decisión del usuario. Sin él el sistema funciona igual.
* El cambio de CI (etiquetas → Release en borrador) y `publish: github` se harán al empezar la Fase 1.5.
