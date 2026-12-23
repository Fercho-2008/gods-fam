# Prompt para ChatGPT — estado de GOD'S FAM (22-12-2026)

> Copia todo lo que hay debajo de la línea y pégalo en ChatGPT.

---

Hola. Te pido una **revisión crítica y honesta** del estado de un proyecto de software que estoy desarrollando con ayuda de
otra IA (Claude Code). Quiero saber **cómo vamos, qué falta, qué riesgos ves y qué orden de trabajo me recomiendas** para
llegar a una versión 1.0 que se pueda usar cada domingo en un culto real sin miedo a fallos. Te doy todo el contexto.

## 1. Qué es el proyecto

**GOD'S FAM** es un programa de escritorio de **proyección y realización audiovisual para iglesias** (una alternativa propia
a programas como EasyWorship o ProPresenter), hecho para la Iglesia Maranatha. Eslogan: *One family. One purpose. One worship.*

- **Plataforma:** Windows 10/11 de 64 bits. Tiene que funcionar **100 % sin Internet** (lo opcional que usa red, como
  las actualizaciones, nunca es imprescindible).
- **Ordenador de la iglesia (modesto):** Intel i7-6700K, 16 GB de RAM, tarjeta gráfica GeForce 940M. Nada de efectos pesados.
- **Cámaras previstas:** Canon EOS 250D, XA40 y XA60, entrando por capturadora HDMI→USB o utilidades tipo webcam.
- **Usuarios:** voluntarios sin conocimientos técnicos. La interfaz está en español, con textos claros y sin jerga.
- **Estilo visual:** parecido en distribución a EasyWorship 6 (quien venga de ahí debe aprenderlo rápido) pero con identidad
  propia: tema oscuro gris carbón (no negro), paneles pegados, esquinas rectas, aspecto sólido de programa de escritorio
  (no de web), fuente Arial en la interfaz y Tahoma en lo proyectado. Logotipo propio de la iglesia.
- **Código:** repositorio público en GitHub. Nunca se suben Biblias con copyright ni datos personales.

## 2. Tecnología

- **Electron 45** (Node 24 integrado), **React 19**, **TypeScript**, **electron-vite / Vite**.
- **Base de datos SQLite** con el módulo integrado `node:sqlite` (sin módulos nativos), búsqueda de texto completo FTS5
  sin acentos, **migraciones** numeradas (vamos por la v13) con copia de seguridad automática antes de cada migración.
- Comunicación entre ventanas por **IPC con lista cerrada de canales y validación zod** de todo lo que llega.
- Datos del usuario separados de la instalación (en `%APPDATA%\GodsFam`), para que actualizar nunca borre nada.
- **Seguridad:** las ventanas no pueden abrir páginas de Internet; Chromium sin conexiones en segundo plano; política de
  contenido estricta.
- **Pruebas:** 180 pruebas unitarias (Vitest) y 39 pasos de prueba de extremo a extremo sobre Electron real (Playwright).
  GitHub Actions compila y prueba en un Windows real en cada cambio y crea el instalador.
- **Versión actual: 0.4.0** (22-12-2026).

## 3. Lo que ya está hecho y probado

Leyenda: ✅ probado · 🟡 parcial · 🔌 falta probar con hardware real · ❔ sin probar.

### Base del programa
- ✅ Interfaz principal tipo EasyWorship: menús, barra de herramientas con iconos grandes, panel **Servicio** (orden del culto),
  **Preparado** (lo siguiente), **En directo** (lo que ve el público), **Biblioteca** abajo con pestañas (Canciones, Biblia,
  Medios, Fondos, Presentaciones, Alertas) y barra de estado. Paneles redimensionables.
- ✅ Tres diseños de la interfaz a elegir (clásico, moderno y «Mac», que es el de por defecto).
- ✅ Pantalla de inicio con el logo; ventana mínima 640×400.
- ✅ Copias de seguridad automáticas, verificadas (comprobación de integridad en solo lectura); las copias previas a una
  migración nunca se borran.
- ✅ **Deshacer/rehacer** en el servicio (Ctrl+Z / Ctrl+Y) y **Papelera** de 60 días para canciones y servicios.
- ✅ **Exportar/importar servicios** en un archivo propio `.gfservicio` (con canciones, plantillas, imágenes, etc.).
- ✅ Importar canciones desde `.txt`.
- ✅ **Buscar en todo** (Ctrl+Espacio): canciones y Biblia en un solo buscador.
- ✅ Servicio con nombre automático según el día; asistente al abrir «¿Qué canciones tenemos para hoy?».
- ✅ Arrastrar elementos de cualquier biblioteca al servicio.

### Canciones
- ✅ Crear, editar, borrar, buscar, favoritas, notas privadas, etiquetas.
- ✅ Editor de canciones que divide la letra en diapositivas, con etiquetas de sección (Estrofa, Coro…) y colores por sección.
- ✅ Mayúsculas automáticas en palabras como «Dios», «Jesús»… (lista configurable).
- 🟡 **Orden de estrofas** («Orden al proyectar»): hecho y con pruebas unitarias, falta prueba de extremo a extremo.
- ✅ **Plantillas de texto** (fuente, tamaño, posición, color, mayúsculas) por canción o diapositiva.
- ✅ **Diapositivas de texto libre** (anuncios, lemas).

### Biblia
- ✅ Importa Biblias de EasyWorship (`.ewb`, formatos moderno y antiguo) y las guarda en un formato propio cifrado `.gfb`.
  El usuario tiene 8 traducciones (RVR60, NVI, NTV, LBLA, DHH, TLA, PDT, NVI-S).
- ✅ Cuadro de cita rápido «LIBRO CAPÍTULO:VERSÍCULO» con autocompletado; Intro proyecta directamente.
- ✅ Búsqueda por palabras, rangos de versículos, recientes y favoritos, pestañas de traducciones reordenables.
- ✅ Estilos de proyección de versículos (contorno, limpio, franja) con la letra siempre lo más grande posible (autoajuste).
- ✅ **GOD'S FAM INSIGHT:** búsqueda temática bíblica local sin IA (38 temas revisados, 301 pasajes, relaciones entre temas);
  comprobado que todas las citas existen en las 8 Biblias reales.

### Proyección
- ✅ Segunda ventana de proyección a pantalla completa en el monitor elegido; perfiles de pantalla guardables.
- ✅ Botones y atajos: Logo, Negro, Blanco, Limpiar, flechas, Espacio, etc.
- ✅ **Transiciones** de fundido entre diapositivas (duración configurable).
- ✅ **Fondos** por tipo (canciones/Biblia), por canción y por diapositiva; imágenes y vídeos (los vídeos de fondo sin sonido).
- ✅ **Medios** como elementos del servicio: vídeos (con sonido, volumen, pausa, bucle) e imágenes; ajuste «llenar sin deformar».
- ✅ **Fuentes en directo:** cámaras, capturadoras, cámara virtual de OBS, NVIDIA Broadcast, con editor y vista previa en vivo.
- ✅ **Temporizadores** (cuenta atrás) proyectables.
- ✅ **Alertas** encima de lo proyectado (que pasan o fijas) y **reloj** de esquina.
- ✅ **Presentaciones:** importar PowerPoint (por COM de Office) y PDF (con el motor de Windows) como imágenes.
- ✅ **Modo emergencia:** F9 = negro al instante; Mayús+F9 = mensaje de emergencia; si la ventana de proyección se cae o
  se cuelga, se vuelve a abrir sola con lo último.
- ✅ **Modo ensayo:** se recorre el servicio sin que cambie la pantalla del público.
- 🔌 Todo esto está probado con una pantalla virtual y en el PC de desarrollo, **pero aún no con un proyector real en la iglesia**.

### GOD'S FAM CHECK (revisión antes del culto)
- ✅ Revisa letras (errores típicos), ortografía con vocabulario de las Biblias, vídeos que no abren, cámaras, pantallas,
  y vigila CPU, GPU y temperatura. Avisos laterales e indicador en la barra de estado.
- 🔌 Falta probar en el PC de la iglesia (la 940M no informa de su temperatura).

### GOD'S FAM SUNDAY (control desde el móvil)
- ✅ Botón que muestra un **código QR**: se escanea con el móvil y se controla la proyección desde el navegador, por la red
  local, sin app ni Internet.
- ✅ Servidor propio con **PIN de 6 cifras**, bloqueo tras fallos, sesiones con cookie segura, solo IPs privadas,
  comprobación de origen, permisos por dispositivo, sincronización en tiempo real.
- ✅ Desde 0.4.0 la conexión va **cifrada (https)** con un certificado propio generado por el programa (el navegador avisa
  la primera vez de que «no es privada» y hay que aceptarlo).
- ✅ Se elige qué botones aparecen en el móvil.
- 🔌 Falta probar con móviles reales variados (Android, iPhone, tableta) y cortes de Wi-Fi.

### GOD'S FAM UPDATE (actualizaciones)
- ✅ Actualizador propio con **firma digital Ed25519** (no hay certificado de firma de código de Windows), descarga reanudable,
  copia previa de la base de datos, historial, **vuelta atrás** si la nueva versión falla al arrancar.
- ✅ Publicación: una etiqueta en GitHub crea el instalador firmado como borrador; el usuario lo publica.
- ✅ CI de Windows en verde.

### SION — asistente de voz (nuevo en 0.4.0, apagado por defecto)
- ✅ Tres asistentes a elegir con voces distintas de Windows: **SION** (voz masculina), **SHALOM** y **EDÉN** (femeninas).
  Siempre tratan de «usted».
- ✅ **Reconocimiento de voz local sin Internet** (Vosk, modelo pequeño en español de ~40 MB incluido en el instalador),
  en una ventana oculta aparte para no frenar la interfaz.
- ✅ Se despierta con «Oye + nombre» o con el botón «Hablar», y **entiende la orden dicha de un tirón**
  («Oye Sion, proyecta Santo por siempre»), incluso con una pausita tras el nombre o si oye mal el «oye».
- ✅ Órdenes: proyectar canciones o pasajes por su nombre/cita, negro/blanco/logo/limpiar, siguiente/anterior,
  «la segunda diapositiva», «la última», cambiar de traducción («en la NVI»), cambiar de asistente («quiero hablar con Shalom»),
  crear una canción nueva con título, desactivarse. Si no entiende, pide que se repita.
- ✅ Responde con voz y muestra una **esfera 3D animada** (Canvas 2D, ~1,8 ms por fotograma, 60 fps) que se mueve con el
  volumen de quien habla; se puede colocar en cualquier lugar. Aura de color al activarse.
- ✅ Panel de ajustes propio (micrófono, altavoz, sensibilidad, tamaño, posición, probar con mi voz).
- ✅ **Desde el móvil** (Sunday): pulsar para hablar o modo manos libres usando el micrófono del móvil.
- 🟡 Probado con voz sintética en la app real y por el usuario con su voz (funcionaba bien); falta probar con la voz del
  usuario tras los últimos arreglos, en la iglesia con ruido, y con móviles reales.

## 4. Lo que falta (según nuestra propia lista)

### Inmediato (planificado para mañana)
1. Que **GOD'S FAM CHECK** compruebe también a SION (modelo de voz, micrófono, voz de Windows).
2. **Perfiles** al estilo EasyWorship (aún por concretar: ¿perfiles de usuario con sus propios ajustes y bibliotecas?).
3. **GOD'S FAM MOTION:** animaciones tipográficas por fragmento de texto en las canciones (máquina de escribir, flotación,
   zoom suave, revelado, palabra a palabra, pulso, brillo, agitación suave), opcionales, ligeras, con vista previa,
   guardadas de forma segura y desactivables globalmente, sin sustituir el fundido entre diapositivas.

### Resto de la Fase 1 (núcleo para usar en un culto)
- Probar **con dos pantallas reales y el proyector de la iglesia** (lo más importante y aún sin hacer).
- Copias de seguridad: historial del esquema, **restaurar una copia desde la propia app**, aviso si la base de datos es más nueva que el programa.
- Prueba de extremo a extremo del orden de estrofas.
- Carpetas/categorías de canciones; importar OpenLyrics y bibliotecas de otros programas.
- Revisar la lista de mayúsculas automáticas (palabras con doble sentido: Señor, Padre, Rey).
- Importar 8 Biblias bloquea ~7 s el proceso principal (conocido).

### Fase 1.5 (experiencia y fiabilidad, hasta 1.0)
- Centro de anuncios, importación inteligente, pantalla de escenario (para los músicos), mejoras de perfiles.
- **Criterio de 1.0:** Fase 1 completa + funciones críticas probadas **un mes de cultos reales sin fallos bloqueantes**.

### Fase 2 (producción audiovisual)
- Integración con OBS, NDI, pantalla de escenario, cámaras y audio avanzados.

### Aplazado expresamente
- Subtítulos y traducción en directo.

### Pendiente de decidir
- Firma de código de Windows (sin ella, Windows SmartScreen avisa al instalar).
- Si el repositorio sigue público.

## 5. Lo que te pido

Responde en español, con detalle y sin adularme:

1. **Valoración general:** ¿en qué punto real está el proyecto comparado con un programa de proyección profesional?
   ¿Qué porcentaje aproximado del camino hasta una 1.0 fiable dirías que está hecho?
2. **Huecos importantes:** ¿qué funciones que una iglesia espera de un programa así **no aparecen** en la lista?
   (piensa en el operador del domingo, los músicos, el pastor, el equipo de medios).
3. **Riesgos:** ¿qué puede fallar en un culto real con este diseño y este hardware? (Electron en una 940M, vídeos,
   segunda pantalla, reconocimiento de voz con ruido y música, red local del móvil, actualizaciones sin firma de código…)
   ¿Cómo lo mitigarías?
4. **Prioridades:** ordena lo que falta en una lista por prioridad para llegar antes a algo usable el domingo,
   y di qué dejarías para después o eliminarías por ser poco útil o arriesgado.
5. **Plan de pruebas en la iglesia:** propón una lista concreta de comprobaciones para hacer en el PC y el proyector reales
   antes del primer culto (y un «plan B» si algo falla en directo).
6. **SION y MOTION:** opinión sincera: ¿aportan valor real en un culto o son distracciones? ¿Qué condiciones deberían cumplir
   para no poner en riesgo la proyección?
7. **Calidad del proceso:** ¿te parece bien la forma de trabajar (pruebas automáticas, CI en Windows, migraciones con copia,
   actualizaciones firmadas, rama aparte para lo experimental)? ¿Qué añadirías?
8. **Siguientes 3 pasos concretos** que harías mañana si fueras el jefe del proyecto.
