---
name: gods-fam-review
description: Revisión de código, arquitectura y seguridad de GOD'S FAM. Úsala antes de hacer commit de cualquier cambio importante (módulo nuevo, canal IPC, migración, ventana, dependencia nueva, acceso a archivos o red) y cuando el usuario pida revisar el código o la seguridad de Electron, IPC o almacenamiento.
---

# GOD'S FAM — revisión de código y seguridad

Normas generales: skill `gods-fam-project`. Pruebas: skill `gods-fam-qa`. Esta skill es la **lista de comprobación**.

## Cómo revisar

1. Ver el cambio completo: `git diff` (o `git diff HEAD~1` tras un commit).
2. Para buscar fallos de lógica, usar también la skill integrada de Claude Code `/code-review`;
   para cambios de seguridad, `/security-review`. Esta lista añade lo específico de GOD'S FAM.
3. Clasificar cada hallazgo: **crítico** (pérdida de datos, fallo de seguridad, cuelgue en directo) · **importante** · **menor**.
   Los críticos se arreglan antes del commit.

## Seguridad de Electron

- Toda ventana: `contextIsolation: true`, `nodeIntegration: false`, `sandbox: true`. Nunca `webSecurity: false`.
- El renderer solo usa `window.gf` (preload). Nada de exponer `ipcRenderer` ni módulos de Node.
- CSP estricta en producción (`src/main/security.ts`); no añadir `unsafe-eval` ni orígenes remotos.
- Navegación y ventanas nuevas bloqueadas; enlaces externos solo con `shell.openExternal` y `https:`.
- Permisos: solo los de la lista de `security.ts`. Cualquier permiso nuevo se justifica.
- La red: solo desde el proceso principal, con tiempo límite, y nunca necesaria para funciones esenciales.

## IPC

- Canal nuevo = añadirlo a `src/shared/channels.ts` + esquema zod en `src/shared/ipc.ts` + manejador en
  `src/main/ipc/register.ts`. Sin esquema no hay canal.
- Validar en el **proceso principal**, nunca confiar en el renderer. Comprobar remitente (`isTrustedSender`).
- Rutas de archivo que vienen del renderer: solo las elegidas en un diálogo del proceso principal o dentro de
  carpetas conocidas. Nada de `path` arbitrario para leer o borrar.
- Respuestas `{ok,data}|{ok,error}`; los errores no filtran rutas internas innecesarias.
- **Datos privados** (notas privadas, futuras notas del escenario) nunca se envían a la ventana de proyección pública:
  se filtran en el proceso principal antes de enviar, no se ocultan con CSS.

## Almacenamiento y datos

- SQL solo en `src/database/`; siempre parámetros (`?`/`:nombre`), nunca concatenar texto del usuario.
- Migración nueva: añadida al final, nunca editar una publicada, dentro de transacción, sin borrar datos sin copia,
  con prueba unitaria que migra desde la versión anterior **con datos**.
- Nada se escribe dentro de la carpeta de instalación; todo en `%APPDATA%\GodsFam` (`src/main/paths.ts`).
- Copias de seguridad que protegen una migración no deben poder borrarse por la limpieza automática.
- Nada personal ni con copyright (`.ewb`, copias, datos) entra en el repositorio público: revisar `git status`.

## Arquitectura y calidad

- ¿Respeta la fase actual del máster (`ROADMAP.md`)? ¿Prepara algo aplazado sin que se haya pedido? → fuera.
- Módulos separados: un módulo no importa los internos de otro; lo compartido va a `src/shared/` o `components/`.
- Sin duplicación: antes de escribir una función, buscar si ya existe (`src/shared/slides.ts`, `utils/`, repositorios).
- Lo más simple que funcione; sin abstracciones para casos que no existen todavía.
- Errores: ningún fallo de vídeo, archivo o pantalla debe cerrar la app ni dejar la proyección en blanco sin aviso.
- Rendimiento: nada pesado en el hilo principal durante el directo; sin efectos costosos (GeForce 940M).
- Dependencia nueva: licencia compatible, mantenida, funciona offline, sin módulos nativos salvo justificación
  (rompen la compilación cruzada para Windows).
- Textos de interfaz en español claro; fuentes Arial (interfaz) y Tahoma (proyección); tema gris del proyecto.

## Resultado

```
Revisión: N críticos · N importantes · N menores
[crítico] archivo:línea — problema — consecuencia — arreglo
...
Veredicto: listo para commit | arreglar antes
```
