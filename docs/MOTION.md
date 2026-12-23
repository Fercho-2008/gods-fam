# GOD'S FAM MOTION — animaciones tipográficas (✅ hecho el 23-12-2026, falta probarlo en el proyector real)

Especificación pegada por el usuario el 22-12-2026. Resumen fiel; los puntos marcados como «IMPORTANTE» son literales en intención.

## Objetivo
Seleccionar palabras, frases o fragmentos dentro de las diapositivas de las canciones y aplicarles animaciones visuales,
sencillas, profesionales y **opcionales**. Las letras deben tener vida sin perder legibilidad. Nada de «vídeo musical».

## 1. Inspección previa obligatoria (antes de programar)
Editor de canciones y diapositivas (SongEditor), cómo se guarda y reproduce cada diapositiva (slides.ts, Presentation/Slide,
OutputStateSchema), transiciones actuales (Fade en SlideView), estilos/fuentes/tamaños/colores/alineación/fondos (plantillas,
autofit), comunicación editor ↔ proyección (projection.ts → output:update). **Nada de sistema paralelo**: integrarlo y reutilizar.
No romper lo que funciona.

## 2. Botón MOTION / «Animar texto» en el editor de canciones
Seleccionar texto → botón → panel pequeño con animaciones → parámetros → vista previa → confirmar y guardar.
Discreto, integrado. Si no hay texto seleccionado, decirlo de forma sencilla.

## 3. Selección
Una palabra, varias, frase completa, varios fragmentos independientes; animaciones distintas en una misma diapositiva;
modificar o quitar después. **La animación va ligada al fragmento, no a toda la diapositiva** (salvo que se seleccione todo).
Conservar saltos de línea, espacios, puntuación, formato y orden. **No modificar el texto de la canción** para animar.

## 4. Animaciones iniciales
A. Máquina de escribir — velocidad, pausa inicial, por caracteres o por palabras.
B. Agitación suave — intensidad, velocidad, duración (elegante, nunca vibración exagerada).
C. Flotación — distancia, velocidad, dirección de entrada.
D. Zoom suave — escala inicial, duración, suavidad.
E. Revelado progresivo — máscara, dirección.
F. Aparición por palabras — velocidad, intervalo, dirección.
G. Pulso suave — leve variación de tamaño, sin movimiento continuo excesivo.
H. Brillo sutil — reflejo que cruza el texto, manteniendo contraste.

## 5. Parámetros
Solo los que necesite cada efecto (duración, velocidad, retraso, intensidad, dirección, intervalo). Panel sencillo para voluntarios.

## 6. Vista previa en el editor
Reproducir, repetir, detener, comparar normal vs animado. Nunca toca lo proyectado. **Mismo motor que la proyección.**

## 7. Guardado
Con la canción/diapositiva; se conserva al reabrir, duplicar canción o diapositiva, editar el texto (si el fragmento sigue
válido), cambiar fondo, tamaño o estilo. Texto borrado/cambiado → sin referencias rotas. **Nunca HTML arbitrario ni código**:
estructura de datos segura (zod) compatible con la BD (migración nueva, nunca editar una publicada).

## 8. Proyección
Solo en la ventana de proyección (y la vista previa del editor). No en el editor, la interfaz ni las miniaturas.
Funciona con Preparado, En directo, siguiente/anterior y las transiciones. **MOTION NO sustituye ni duplica el Fade**:
son sistemas independientes que conviven (Fade entre diapositivas + Typewriter en una frase + Float en otra + resto estático).

## 9. Legibilidad (prioridad absoluta)
Sin movimientos exagerados, sin ocultar texto, contraste, sin interferencias, sin desapariciones inesperadas, duraciones cortas.
Tras la entrada el texto queda estable. Pulso/Agitación configurables o desactivables uno a uno.

## 10. Rendimiento (940M)
CSS ligero, transform/opacity, sin IA, sin red, sin librerías pesadas, sin 3D complejo, nada activo cuando no hace falta.
Opción global para desactivar MOTION sin tocar las canciones.

## 11. Ajustes de proyección
Activar/desactivar global, animación predeterminada, permitir movimiento continuo, límites de duración, restaurar valores.
Lo global no sobrescribe lo guardado en cada canción. Desactivado = letras normales.

## 12. Seguridad y compatibilidad
No cambiar canciones/servicios ni las 8 Biblias; motor de proyección lo mínimo; canciones antiguas siguen igual; si un efecto
falla → texto completo normal; nunca negro ni retrasos en los controles. **El culto debe poder seguir aunque MOTION falle.**

## 13. Pruebas obligatorias
1 una palabra · 2 una frase · 3 varios fragmentos · 4 animaciones distintas en una diapositiva · 5 modificar · 6 eliminar ·
7 guardar y reabrir · 8 duplicar canción y diapositiva · 9 con Fade · 10 cambio rápido de diapositivas · 11 con vídeos y fondos ·
12 desactivación global · 13 rendimiento con varias a la vez · 14 errores de animación. El texto nunca queda invisible o incompleto
si se interrumpe una animación.

## 14. Informe final
Qué se hizo, qué animaciones funcionan, parámetros, cómo se guardan, integración con la proyección, pruebas, rendimiento,
problemas, pendientes. Separar pruebas automáticas de pruebas en el ordenador y en un proyector real.

## Estado (23-12-2026)
Preferencias del usuario: botón en la barra del editor + clic derecho · panel junto a la vista previa · intensidad sutil por
defecto · Pulso/Agitación/Brillo 2 veces y quietos · varias frases una tras otra · se reproduce cada vez que sale la diapositiva.

Cómo está hecho (sin sistema paralelo):
- Reglas puras `src/shared/motion.ts` (formato `SongMotion {slides:{"n":[MotionMark]}}` con zod, `parseMotion` limpia lo guardado o
  importado, `lyricsSelection` pasa la selección del cuadro de la letra a diapositiva+posición, `remapMotion` sigue al fragmento al
  editar —diapositiva movida, editada o copiada— y lo quita si ya no existe, `plan` reparte los tiempos con el máximo de Configuración).
  Pruebas `tests/unit/motion.test.ts` (14).
- BD: migración v14 `songs.motion` (JSON). SongsRepo lo limpia al leer y al guardar. `.gfservicio` lo trae limpio.
- `songPresentation` pone `Slide.motion` (solo marcas que siguen coincidiendo con el texto) antes del orden de estrofas: las repeticiones
  también se animan. `OutputStateSchema` valida `slide.motion` y `motion` (encendido, continuo, máximo).
- Motor: `components/MotionText.tsx` + `motion.css` dentro de `SlideText` (SlideView). Solo anima con la prop `animate`: la ventana de
  proyección (output.tsx) y la vista previa del editor. Monitor, miniaturas y Preparado: texto normal. Palabras en inline-block
  (transform/opacidad; el brillo es un drop-shadow corto). Al medir el tamaño de letra se quitan las animaciones (`.mo-measure`).
  `MotionGuard`: si falla, texto normal. Es independiente del Fade (capa de contenido).
- Editor: botón «Animar texto» (`.se-motion-btn`), clic derecho (Cortar/Copiar/Pegar/Animar), panel `modules/songs/MotionPanel.tsx`
  (8 efectos, velocidad, intensidad, dirección, letra/palabra, espera), fragmentos subrayados en dorado en la letra, Reproducir /
  Sin animar bajo la vista previa. Cursor dentro de un fragmento + botón = cambiarlo.
- Configuración → General: bloque MOTION (`settings.motion`: enabled, defaultFx, continuous, maxMs, Restaurar valores).

Pruebas en el programa real: `tests/lab/motion.mjs` (todas en verde): una palabra, frase, varios fragmentos con efectos distintos,
modificar, eliminar, guardar y reabrir, editar texto y copiar diapositiva, proyección con fundido, 14 cambios rápidos de diapositiva
(una sola capa, texto completo), desactivación global (no borra nada), datos inválidos rechazados, 60 fps en este PC.
Pendiente: probarlo en el proyector y la GeForce 940M de la iglesia; con un vídeo de fondo real (no hay vídeos en las pruebas);
«duplicar canción» no existe en el programa (duplicar el elemento del servicio sí conserva la animación: es la misma canción).