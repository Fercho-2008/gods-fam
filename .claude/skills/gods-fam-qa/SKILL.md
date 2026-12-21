---
name: gods-fam-qa
description: Pruebas y control de calidad de GOD'S FAM. Úsala antes de dar por terminada cualquier función o cambio, al preparar una versión, y cuando haya que probar proyección o multimonitor, vídeo e imagen, importación de Biblias o canciones, copias de seguridad, restauración, migraciones, actualizaciones o rendimiento, o redactar un informe de errores y pendientes.
---

# GOD'S FAM — pruebas y calidad

Normas generales del proyecto: skill `gods-fam-project`. Aquí, **cómo se prueba y cómo se informa**.

## 1. Batería mínima (siempre, antes y después de cambiar código)

```powershell
npm run typecheck
npm test
npm run build
node tests/e2e/smoke.mjs
```
- En Linux sin pantalla: `xvfb-run -a -s "-screen 0 1920x1080x24" node tests/e2e/smoke.mjs`.
- Capturas de las pruebas e2e: `$env:GF_SHOTS = "<carpeta temporal>"` antes de lanzarlas. Mirar las capturas.
- Las pruebas usan `GODSFAM_DATA_DIR` con una carpeta temporal: **nunca** probar contra los datos reales del usuario.
- Biblias reales: `$env:GF_EWB_DIR = "<carpeta con .ewb>"; npm test`. Los `.ewb` **nunca** se copian al repositorio;
  en pruebas automáticas se usa el `.ewb` sintético de `tests/helpers/fakeEwb.ts`.
- Si una prueba se salta (skipped), decir cuál y por qué.

Si se rompe algo que antes funcionaba, es una **regresión**: se arregla antes de seguir con lo nuevo.

## 2. Qué probar según el área

| Área | Prueba automática | Prueba real (manual) |
|---|---|---|
| Base de datos y migraciones | Unitarias: esquema nuevo, migrar desde cada versión anterior con datos, migración fallida = sin cambios, BD más nueva = aviso | Copiar una BD real antigua a una carpeta temporal y abrirla con la versión nueva |
| Copias y restauración | Crear copia, verificar `integrity_check` del archivo, restaurar en carpeta temporal, contar filas | Restaurar desde la interfaz y comprobar canciones y servicios |
| Biblias | `.ewb` sintético: importar, libros, capítulo, pasaje, búsqueda sin tildes, referencias en español | Las 8 Biblias reales con `GF_EWB_DIR` (tiempo de importación, versículos agrupados como TLA) |
| Canciones | División en diapositivas, etiquetas, dividir cada N líneas, búsqueda sin acentos | Crear una canción larga y proyectarla |
| Proyección | e2e: se abre la 2.ª ventana con el texto correcto; Negro/Blanco/Logo/Limpiar; atajos | 🔌 Con 2 pantallas reales: monitor correcto, pantalla completa, desconectar y reconectar el cable en pleno uso |
| Autoajuste | Unitarias de la función de ajuste: textos largos y cortos, 16:9 y 4:3, nunca se sale del margen seguro | Comparar vista previa y proyección (deben ser idénticas) |
| Vídeo e imagen | Archivo inexistente, formato no soportado: aviso sin bloquear | 🔌 Vídeo 1080p H.264 fluido en el PC de la iglesia; medir CPU/GPU |
| Instalador y actualizaciones | CI de Windows genera el instalador | Instalar, crear datos, instalar la versión siguiente encima: los datos siguen ahí |
| Offline | e2e: `fetch` externo bloqueado | Arrancar con el cable de red desconectado |
| Rendimiento | — | Administrador de tareas: memoria y CPU en reposo y proyectando; arranque < 5 s en el PC de la iglesia |

Lo que necesita hardware que no está disponible se marca 🔌 y se dice explícitamente que **no se ha probado**.

## 3. Reglas

- Una prueba que se escribe para una función nueva debe **fallar** sin la función (si no, no prueba nada).
- No relajar ni borrar pruebas para que pasen. Si una prueba estaba mal, explicarlo.
- Probar los casos de error, no solo el camino feliz: archivo perdido, pantalla desconectada, BD dañada, disco lleno.
- Para la interfaz: abrir la app de verdad (`npm run dev` o `node tests/e2e/smoke.mjs` con capturas) y mirar.

## 4. Informe (al terminar cada tarea)

```
Pruebas: typecheck ✅ · unitarias N/N ✅ (M saltadas: motivo) · build ✅ · e2e N/N ✅
Probado de verdad: …
No probado y por qué: … (🔌 hardware / 📜 licencia / ❔ falta tiempo)
Errores encontrados: [crítico|advertencia|mejora] descripción · cómo reproducirlo · estado
Pendiente: …
```
Actualizar `TODO.md` con el estado real de cada función tocada.
