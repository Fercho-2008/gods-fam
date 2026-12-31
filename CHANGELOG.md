# Registro de cambios

Formato basado en [Keep a Changelog](https://keepachangelog.com/es-ES/1.1.0/). Versionado [semántico](https://semver.org/lang/es/).

## [Sin publicar]

## [0.9.4] - 2026-12-31

### Añadido
- Control remoto: GOD'S FAM SION (el asistente aparte de Windows, en este mismo ordenador) puede manejar GOD'S FAM por
  completo: proyectar versículos y canciones, pasar diapositivas, negro/blanco/logo, preparar el servicio, el CHECK…
  Entra con el PIN del control remoto (botón Sunday encendido) y usa el motor del asistente de GOD'S FAM sin necesidad
  de tenerlo encendido ni de que hable. Mismos permisos que el móvil.

## [0.9.3] - 2026-12-28

### Corregido
- Biblia: el número del versículo no salía con un versículo por diapositiva (aunque el ajuste estuviera activado).
- Biblia: al teclear un libro sin haber hecho clic en el cuadro de la cita (por ejemplo, nada más abrir el programa),
  el cuadro se quedaba solo con el libro; ahora siguen las tres casillas y el libro nuevo empieza en 1:1.
- Biblia: el clic en una casilla del cuadro (libro, capítulo o versículo) la deja seleccionada también con el ratón de
  verdad.
- Biblia: el cuadro de la cita solo deja escribir capítulos y versículos que existen (antes admitía «Juan 3:316»); si al
  añadir una cifra se pasa, empieza de nuevo con ella.

## [0.9.2] - 2026-12-28

### Añadido
- Biblia: cuadro de la cita con tres casillas (libro, capítulo y versículo) que siempre se ven; la casilla elegida va
  en azul. Espacio o las flechas pasan de una a otra; las letras cambian solo el libro (capítulo y versículo se quedan);
  Espacio en el versículo añade el siguiente a la misma diapositiva, cada uno con su número.
- Biblia: busca mientras se escribe la cita y la deja en Preparado; lista con el libro entero seguido que baja sola al
  versículo; recuerda el versículo al cambiar de pestaña y de traducción; la lupa busca sola.
- Configuración → pestaña «Biblia»: «Mostrar el número de cada versículo» (activado), letra de los versículos,
  versículos por diapositiva y tamaño de la cita. El número se ve grande, blanco y un poco elevado.
- Canciones: formato como en un procesador de textos (tamaño, color, negrita, cursiva, subrayado; Ctrl+B/I/U) sobre lo
  seleccionado en la letra, y cuadro del texto que se mueve y cambia de tamaño en cada diapositiva, con «Aplicar el
  mismo diseño a todas». Se ve en la pantalla y en External «igual». Migración v18.
- Canciones: «Mostrar autor y copyright en pantalla» (Configuración → Canciones), desactivado por defecto.
- External: sombras nuevas (fuerte, contorno grueso, contorno + sombra, halo oscuro).

### Cambiado
- Ctrl+A no hace nada (choca con un atajo de OBS); solo el cuadro de la letra de las canciones selecciona todo.
- «Limpiar» se queda puesto hasta volver a pulsarlo.

### Corregido
- Aviso falso «pantalla de proyección no conectada» cuando Windows cambia el número de la pantalla.
- External: la cita ya no se monta encima de la letra.

## [0.9.1] - 2026-12-27 «Kairós»

### Añadido
- Kairós (botón al lado de «Reloj»): proyectar un temporizador, un vídeo, una imagen, una fuente o un fondo a una hora
  («A las…») o dentro de un tiempo («Dentro de…»). Lo programado y cuánto falta se ve en el panel, en el propio botón y en
  el centro de la barra de abajo. Si se proyecta otra cosa a mano, se quita lo que puso Kairós, pero lo pendiente sigue.
  Sin nada programado no consume nada; con algo, una comprobación por segundo.
- Selectores con miniaturas fijas (vídeos con su fotograma, cámaras con su foto, temporizadores dibujados) en Kairós y en
  External Projection. En External también se puede elegir un archivo del PC («De mi PC…»; queda también en Fondos).
- Carpetas dentro de carpetas en Fondos, Imágenes, Vídeos, Fuentes y Temporizadores, con la ruta arriba
  («Vídeos › Bodas › 2026»), arrastrar cosas y carpetas encima y «Mover a…». Borrar una carpeta sube lo de dentro un nivel.
  Migración v17.
- Clic derecho: «Ordenar por» (nombre, fecha y, en Fondos, tipo) en todas las bibliotecas; cambiar nombre también en
  Fuentes y Temporizadores; miniatura de las fuentes (foto fija de la cámara, se saca sola la primera vez).
- GOD'S FAM MEDIA: «Guardar una copia en mi PC…» tras crear un fondo o un vídeo.

### GOD'S FAM MEDIA rev 10
- Vídeo «Entre líneas» (Vídeos): páginas de la Biblia muy cerca con una palabra resaltada en el centro mientras las
  páginas cambian, y frases que se escriben. Tres guiones (Bienvenida, Antes de empezar, Predicación), la palabra y las
  frases se cambian. Las páginas son versículos reales de la Biblia que se usa en GOD'S FAM donde la palabra sale de
  verdad; si no sale, va como título con versículos alrededor (con un programa anterior a 0.9.1 usa un texto de muestra).

### GOD'S FAM MEDIA rev 9 (llega sin actualizar el programa)
- Cada fondo móvil aparece también en «Fondos fijos» como imagen (también los que se añadan en el futuro).
- «Momento de la imagen»: la galería busca los 8 mejores instantes del fondo y marca el recomendado (el que mejor deja
  leer la letra); se elige con un clic y la imagen se guarda exactamente así.

### GOD'S FAM MEDIA rev 8 (llega sin actualizar el programa)
- Ocho fondos móviles 3D con mucho movimiento real: Hyperdrive, Chrome Storm, Mechanical Pulse, Solar Vortex,
  Silk Cyclone, Gravity Waves, Portal Shift y Energy Torrent. Bucles de 30 s sin saltos (vídeos de 30 o 60 s),
  zona de lectura más tranquila en el centro y brillo pensado para llevar letra blanca encima.
- Al descargar un fondo se puede elegir guardarlo en Fondos o en Medios.

## [0.9.0] - 2026-12-26 «Carpetas»

### Añadido
- GOD'S FAM MEDIA, vídeos de bienvenida: diseño «Papel» con dos guiones (Bienvenida y Antes de empezar), frases
  editables, iconos animados y seis combinaciones de color. Llega por el paquete de MEDIA, sin instalar nada.
- Diseño «Retratos»: fotos en blanco y negro teñidas de un color, palabras que entran una a una con la última en letra
  caligráfica y transiciones que transforman una escena en la siguiente. Tres guiones (Bienvenida, Antes de empezar,
  La Palabra) y seis colores. Las 16 fotos son de dominio público (CC0) y van dentro del paquete de MEDIA.
- 12 fondos móviles nuevos en GOD'S FAM MEDIA, calculados en la tarjeta gráfica: Heavenly Light, Silk Flow, Liquid Glass,
  Celestial Dust, Aurora Sky, Ethereal Clouds, Golden Horizon, Sacred Geometry, Ocean Veil, Soft Prism, Luxury Ribbons y
  Living Marble. Bucle perfecto de 15 s, centro tranquilo para la letra, seis colores cada uno y «Personal».
- Paquete MEDIA rev 6: los 12 fondos móviles más brillantes y con más contraste (en proyector y televisión se veían
  apagados) y con más movimiento (rev 7: el triple de recorrido, sin coste extra para el ordenador). Los fondos «en línea» que se estén proyectando se recargan solos al llegar
  un paquete nuevo.
- Carpetas en Fondos y en Medios (Imágenes y Vídeos): botón «Nueva carpeta», arrastrar archivos encima para guardarlos,
  «Mover a carpeta…» en el clic derecho, y lo añadido estando dentro de una carpeta se queda en ella. Borrar una carpeta
  no quita sus archivos: vuelven fuera. Migración v16 (`media_folders`, `media.folder_media`/`folder_bg`).
### Quitado
- Los fondos de prueba «Luces de gloria» y «Lluvia de luz». Los fondos «en línea» ya creados con ellos pasan solos a
  Heavenly Light y Celestial Dust.

## [0.8.0] - 2026-12-26 «GOD'S FAM MEDIA»

### Añadido
- **GOD'S FAM MEDIA** (botón «Media» de la barra): galería en su propia ventana con Temporizadores, Fondos fijos,
  Fondos móviles y Vídeos. Cada diseño se elige, se le cambia el color (también degradados) y se descarga en ese color
  y en la calidad elegida (720p, 1080p o 4K); queda en Fondos y funciona sin Internet. La galería entera se actualiza
  por Internet sin instalar una versión nueva (paquete firmado). Primeros diseños: Luces de gloria, Lluvia de luz (sustituidos en la rev 5 por 12 fondos móviles con shaders),
  Cielo sereno y Amanecer en la cruz.
- Fondos «en línea»: se añaden al momento sin descargar (icono de nube en Fondos), se mueven al proyectarlos y
  solo se ven con Internet; si se va la conexión se quedan en negro y vuelven solos.
- Temporizadores de cine en GOD'S FAM MEDIA: Brasas, Ciudad en calma y Estelas. Se eligen color, minutos, texto y
  mensaje final, y se crean como vídeo en Medios.

## [0.7.0] - 2026-12-26 «Más ligero»

### Añadido
- **Línea de tiempo en los vídeos**, en Preparado y en En directo: se ve por dónde va y se arrastra para saltar a otro momento.
  En Preparado el vídeo se puede reproducir y pausar sin que salga en pantalla.
- **Barra de tiempo en los temporizadores**: en la cuenta atrás se arrastra para cambiar el tiempo que queda.
- **Doble clic proyecta al momento** cualquier cosa (canción, versículo, imagen, vídeo o elemento del servicio), sin tener que
  prepararla antes.
- **External Projection «Igual que la proyección» sin fondo**: solo la letra, con el fondo transparente.
- **Ocultar avisos de GOD'S FAM CHECK para siempre** (p. ej. una Biblia incompleta) y volver a mostrarlos desde la ventana
  de Check, en «Avisos ocultos». Los avisos del equipo (temperatura, uso) también tienen «No volver a avisar».
- **Corrector**: en el cuadro de cita de la Biblia no se deja escribir un libro que no existe («jhuan», «juana») y una cita
  mal escrita se corrige al pulsar Intro («jhuan 3:16» → Juan 3:16). En el editor de canciones salen las posibles faltas
  (tildes y letras cambiadas, con el texto de las Biblias como diccionario) y se corrigen con un clic.
- **Atajos de teclado desactivables** (Configuración → General): todos, solo los que llevan Ctrl (sin los de una tecla como B,
  W, flechas, Espacio o F5, que se pulsan sin querer) o ninguno.
- **Arrastrar imágenes y vídeos desde el explorador de Windows** a la pestaña abierta: en Fondos van a Fondos; en Medios, a
  Vídeos o Imágenes.

### Mejorado
- **Cambio entre fondos distintos sin pasar por negro ni trabarse**: el fundido espera a que el fondo nuevo tenga imagen.
- **Mucho menos consumo con fondos de vídeo**: las miniaturas de las diapositivas son un fotograma fijo (antes cada una
  abría el vídeo) y, con la proyección abierta, el monitor En directo no vuelve a reproducir el vídeo de fondo.
  Medido en el PC de pruebas (GeForce 940M / Intel HD 530), canción con fondo de vídeo 1080p en directo, otra en Preparado
  y la proyección abierta: procesador 2,4 % → 1,2 %, tarjeta gráfica 32 % → 23 %, RAM 780 MB → 700 MB, reproductores de
  vídeo en la ventana principal 18 → 0. Lo que queda es el vídeo de la proyección (sin vídeo: 0,2 % y 0,1 %).
- **Mucha menos RAM con imágenes grandes**: la ventana principal (vistas previas, miniaturas, Fondos y Medios, diapositivas de
  presentaciones) usa una copia pequeña de cada imagen, guardada en `thumbs`; la pantalla de la iglesia usa el original.
  Con 16 fondos 4K: 660 MB → 311 MB de memoria real.
- La vigilancia del equipo lanza menos programas (uso de la gráfica cada 20 s, temperatura cada 60 s).

## [0.6.0] - 2026-12-24 «SION inteligente»

### Añadido
- **SION con inteligencia (modo avanzado, opcional)**: un cerebro que funciona en este ordenador, sin Internet (se descarga
  una sola vez). Conversa, entiende órdenes dichas de cualquier forma, lee y **explica versículos** («¿qué dice Juan 3:16?»,
  «explícamelo»; si el pasaje es largo, lo resume), prepara el servicio pensando («pon primero esta», «déjame pensar»),
  responde a **«¿cómo se hace…?»** explicando los pasos del programa y a **«¿quién eres?»**. Con humor opcional
  (sin bromas / sutil / algo más). En ordenadores con tarjeta gráfica potente usa un cerebro más grande en la tarjeta.
- **Oídos mejorados** (entiende mejor nombres de canciones y citas) y **voz natural**, en los dos modos.
- SION puede **borrar y vaciar servicios** por voz (pregunta antes), contesta «sí» o «no» al momento y lee las respuestas
  largas enteras.
- **External Projection**: la letra de lo que se proyecta para el directo en OBS, vMix, Streamlabs o cualquier programa con
  fuente «Navegador», con fondo transparente, sin capturadora ni croma. Va sola. Estilos «Franja oscura abajo», «Franja con
  imagen de marco» e «Igual que la proyección»; fondo transparente, de color o con un archivo, transparencia, alto, posición,
  marco (borde, color, grosor, esquinas, separación), fuente, tamaño, color, sombra o contorno y la cita. Funciona con el
  programa de directo en este ordenador o en otro de la red (enlace con clave). Pasos explicados dentro de su ventana.
- **Guía rápida** de 4 pasos la primera vez que se abre el programa (servicio, Preparado, Enviar a directo, Negro);
  se repite en Ayuda → Guía rápida para empezar.
- Opción del asistente **«Mostrar lo que dice junto a la esfera»** (activada): apagada, solo se ve «Escuchando…»,
  «Pensando…» o «Respondiendo…».
- **GOD'S FAM CHECK** enseña también lo que está bien del asistente (micrófono, cascos, oídos, voz, cerebro).
- La esfera del asistente aparece **encima de otros programas** cuando GOD'S FAM está detrás, botón **Silenciar SION**,
  avisos hablados del directo y recordatorios antes del culto (apagados por defecto).

### Cambiado
- Un solo diseño del programa: el **estilo Mac** (se quitan Clásico y Moderno).
- SION siempre trata de usted y no inventa datos en las explicaciones (avisa de que son orientativas).

### Corregido
- Si la tarjeta gráfica no consigue arrancar el cerebro, pasa solo al procesador y lo recuerda.
- Las respuestas largas de SION ya no se cortan a mitad.

### Problemas conocidos
- En ordenadores modestos el modo avanzado tarda en contestar (10–25 s en explicaciones y ayuda); con tarjeta gráfica
  potente es mucho más rápido. Las órdenes normales siguen siendo inmediatas.
- External Projection y el cerebro en la tarjeta gráfica aún no se han probado con OBS y la tarjeta reales de la iglesia.

## [0.5.0] - 2026-12-23

### Añadido
- **GOD'S FAM MOTION**: animaciones de palabras o frases en las diapositivas de las canciones. En el editor se selecciona el texto
  y se pulsa «Animar texto» (o clic derecho): Máquina de escribir, Agitación suave, Flotación, Zoom suave, Revelado progresivo,
  Aparición por palabras, Pulso suave y Brillo sutil, con velocidad, intensidad, dirección y espera, y vista previa al momento.
  Solo se anima en la pantalla de proyección; la letra no cambia y, si algo falla, se ve el texto normal.
  Se apaga o se ajusta en Configuración → General (sin borrar lo guardado en las canciones).
- **Modo ligero** (Configuración → General) para ordenadores lentos: sin efectos en la ventana, vídeos de la biblioteca con un
  icono y, con la proyección abierta, el monitor «En directo» no reproduce otra vez los vídeos ni las cámaras.
- SION prepara y proyecta **fuentes (cámaras) por su nombre**, aunque sea un nombre en otro idioma («la cámara chicony», «la
  fuente obs»); si no lo entiende, dice las que hay y se elige con «la primera», «la segunda»…

### Cambiado
- El programa ocupa menos memoria: ya no abre los servicios de cámara y audio de Windows al arrancar (solo con SION encendido),
  y las ventanas de Configuración, editores, INSIGHT, etc. se cargan la primera vez que se abren.
- GOD'S FAM SUNDAY: al mantener pulsado el micrófono del móvil, la voz llega en directo y SION escucha solo al móvil (antes
  escuchaba el micrófono del ordenador). Las preguntas de SION también se contestan desde el móvil.

### Corregido
- Los botones de la barra ya no se montan unos sobre otros («Nuevo servicio», «Nueva canción») en pantallas medianas.

## [0.4.0] - 2026-12-22

### Añadido
- **Asistente de voz SION** (con SHALOM y EDÉN como voces alternativas), apagado por defecto: se enciende con su propio botón
  de la barra (el corazón). Funciona sin Internet: el reconocimiento de voz va dentro del programa.
  - Se despierta con «Oye Sion» (o el nombre del asistente elegido) o con el botón «Hablar», y entiende la orden dicha de un
    tirón: «Oye Sion, proyecta Santo por siempre», «pasa a negro», «la segunda diapositiva», «Juan 3:16 en la NVI»…
  - Proyecta canciones y pasajes por su nombre, cambia de diapositiva, de traducción de la Biblia y de asistente
    («quiero hablar con Shalom»), crea canciones nuevas («crea una canción llamada Dios es fiel») y pide que se repita si no entiende.
  - Responde con voz de Windows y muestra una esfera 3D que se mueve con el volumen de quien habla; se puede colocar donde se quiera.
- **SION desde el móvil** (GOD'S FAM SUNDAY): botón para hablar manteniendo pulsado o modo manos libres. La conexión con el móvil
  va ahora cifrada (https con certificado propio); la primera vez el navegador avisa de que «no es privada»: se acepta una vez.

### Cambiado
- Animaciones del asistente más fluidas (60 fotogramas por segundo; bajan solas a 30 en ordenadores lentos).

## [0.3.0] - 2026-12-22

### Añadido
- **Diapositiva de texto** (Insertar → Diapositiva de texto…, o el botón del servicio vacío): anuncios, lemas o una frase;
  cada bloque separado por una línea en blanco es una diapositiva. Se añade al servicio o se proyecta al momento, y se edita
  con el lápiz del servicio.
- **Plantillas de texto** (Configuración → Plantillas de texto…): letra, aspecto, tamaño, posición, color y mayúsculas, con vista
  previa. Se eligen en cada canción (editor) o diapositiva de texto; sin plantilla se usa el aspecto general.
- **Deshacer y rehacer** los cambios del servicio (Ctrl+Z / Ctrl+Y y menú Editar). En los campos de texto Ctrl+Z sigue deshaciendo el texto.
- **Papelera** (Editar → Papelera): las canciones y servicios borrados se guardan 60 días y se recuperan tal como estaban.
- **Exportar e importar servicios** (Archivo): un solo archivo `.gfservicio` con el orden del culto y lo que necesita (canciones,
  plantillas, temporizadores, fuentes y presentaciones con sus imágenes). Importar solo añade; no duplica canciones idénticas;
  avisa si falta una Biblia o un vídeo en el otro ordenador.
- **Importar canciones desde archivos .txt** (Archivo), también los guardados en ANSI por el Bloc de notas antiguo.
- **Modo emergencia**: botón «Emergencia» en En directo y tecla **F9** = negro al instante sin vídeo ni alerta (lo de antes se
  conserva: B lo vuelve a mostrar); **Mayús+F9** = mensaje de emergencia (se cambia en Ajustes); «Reiniciar la ventana de proyección».
  Si la ventana de proyección se cae o se queda colgada se vuelve a abrir sola con lo último; si vuelve a conectarse la pantalla
  elegida, la proyección regresa a ella; si falla al dibujar una diapositiva se ve negro, nunca un error.
- **Modo ensayo** (botón «Ensayo»): se recorre el servicio con normalidad, pero la pantalla del público no cambia; al terminar todo vuelve a como estaba.
- **Perfiles de pantalla** (Ajustes → Pantallas y salidas): guardan la pantalla de proyección y el aspecto del texto para cambiar con un clic.
- **Buscar en todo** (botón «Buscar» o **Ctrl+Espacio**): canciones, versículos (cita o palabras), presentaciones, vídeos, imágenes,
  temporizadores, fuentes y alertas. Intro = a Preparado, Mayús+Intro = al servicio, Ctrl+Intro = proyectar.
- Migración v13 (tablas `templates` y `trash`, columna `songs.template_id`).

### Mejorado
- **Más fluido**: el programa ya no se vuelve a dibujar entero en cada cambio de diapositiva (el puente del móvil lo provocaba);
  las listas largas de versículos y diapositivas solo dibujan lo que se ve; menús sin desenfoque (pesado en tarjetas modestas).
- Elegir otra pantalla de proyección (o un perfil) mueve la proyección a ella al momento.
- **Alertas** (pestaña y botón de la barra): avisos encima de lo proyectado sin quitarlo. Pasan por la pantalla (N veces)
  o franja fija (N segundos), arriba o abajo, tres tamaños y colores. Se guardan con nombre y se lanzan con un clic desde la barra;
  «Quitar de la pantalla» en cualquier momento. Vista previa en directo mientras se escribe.
- **Reloj** (botón de la barra): hora actual o cuenta atrás hasta una hora («Empezamos en…») en la esquina elegida, encima de todo;
  se aparta solo de la franja de una alerta. Las opciones se guardan (ajuste `clock`).
- **Presentaciones** (pestaña): importar PowerPoint (.pptx/.ppt/.ppsx/.pps/.odp, con el PowerPoint instalado) y PDF (lector de PDF
  de Windows, sin instalar nada). Cada diapositiva se convierte en una imagen de 1920 px en `%APPDATA%\GodsFam\presentations`;
  se proyecta en cualquier PC, se añade al servicio y se arrastra. Las diapositivas ocultas no se importan.
- Migración v12 (tablas `alerts` y `presentations`). Menús Insertar y Herramientas conectados (versículo, imagen/vídeo,
  presentación, cámara, temporizador, alerta, reloj).
- **GOD'S FAM UPDATE**: Ajustes → Actualizaciones. GOD'S FAM busca versiones nuevas (al abrir y cada 12 horas, nunca
  mientras se proyecta; sin Internet no pasa nada), avisa con una tarjeta discreta, descarga con progreso (se puede pausar
  y continúa donde se quedó) y comprueba que la versión es auténtica (firma) y está completa antes de instalarla.
  Antes de instalar hace una copia de seguridad; luego GOD'S FAM se cierra y se vuelve a abrir solo con todo igual.
  Historial de actualizaciones, informe técnico y volver a la versión anterior si algo va mal.
- **Restaurar una copia de seguridad** desde Ajustes → Copias de seguridad (avisa de lo que se cambió después y guarda
  antes la base de datos actual).
- Al **desinstalar**, el programa pregunta si quieres borrar también tus datos (por defecto, no).
- Registro de las actualizaciones de la base de datos (qué versión hizo cada cambio y con qué copia).
- **Sunday más sencillo**: el botón «Sunday» abre una ventana con el **código QR** y el PIN (se enciende solo). Ya no hay
  una pantalla Sunday aparte en el ordenador. En la misma ventana se elige **qué aparece en el móvil** (configuraciones
  rápidas «Solo pasar diapositivas», «Culto», «Completo», o cada botón por separado) con una vista previa del móvil en
  directo. Lo que se quita tampoco se puede hacer desde el móvil.
- **Estilo Mac por defecto** y más distinto: fondo de escritorio con degradado, el servicio como barra lateral con iconos,
  cápsulas de color en «Preparado» y «En directo», filas más amplias. Se aplica una vez a quien ya tenía otro diseño;
  si después se elige otro en Ajustes, se respeta.
- **Logo propio**: en la pestaña Fondos, clic derecho en una imagen → «Usar como logo». Al pulsar «Logo» se proyecta esa
  imagen (marcada con «LOGO»). «Volver al logo de GOD'S FAM» lo deshace.
- **Arrastrar al servicio**: canciones, versículos (la selección entera), resultados de INSIGHT, imágenes, vídeos, fuentes y
  temporizadores se arrastran desde su biblioteca al panel Servicio y quedan justo donde se sueltan. Reordenar dentro del
  servicio sigue igual.
- **Botón Sunday** en la barra de herramientas, al lado de Check, con un icono propio (sol dorado saliendo). En Sunday,
  el botón «Producción» arriba a la izquierda vuelve a la interfaz completa y se ve cuántos móviles están conectados.
- **Estilo Mac renovado**: barra de título y herramientas unidas, paneles tipo tarjeta, filas con selección en píldora azul,
  interruptores en lugar de casillas, campos con anillo azul al escribir, menús translúcidos y «Enviar a directo» con brillo.
- **GOD'S FAM SUNDAY desde el móvil**: en Ajustes → Sunday (móvil) se enciende el control remoto. El móvil o la tableta,
  en la misma Wi-Fi y sin Internet, abre la dirección (o escanea el QR), escribe el PIN de 6 cifras y maneja la proyección
  con botones grandes: enviar a directo, anterior/siguiente, negro/blanco/logo/limpiar, elegir elementos del servicio,
  vídeo y temporizador. Se ve en tiempo real lo que hay en pantalla. Permisos por dispositivo, desconectar uno o todos,
  cambiar el PIN. Apagado por defecto.
- **GOD'S FAM INSIGHT**: botón «INSIGHT» en la Biblia que abre un panel para buscar pasajes por tema o idea
  («arrepentimiento», «Dios no abandona a sus hijos»…) aunque el texto no use esas palabras. Muestra la cita, el texto de
  la traducción elegida, por qué está relacionado y su nivel (muy relacionado / relacionado / complementario); permite
  comparar traducciones, explorar conceptos relacionados, volver atrás y añadir uno o varios pasajes al servicio en orden.
  Funciona sin Internet con una base temática revisada (38 temas, 301 pasajes) que se puede ampliar.
- **GOD'S FAM SUNDAY** (paso 1): modo sencillo para voluntarios, con botones grandes. Se cambia con «Producción / Sunday»
  en la barra de título. Muestra el servicio, Preparado, En directo, el elemento siguiente, Enviar a directo, Anterior/Siguiente,
  Negro/Blanco/Logo/Limpiar y, cuando hace falta, pausa y volumen del vídeo o del temporizador. Usa el mismo motor que Producción.
- Diseño del programa en Ajustes → General: «Clásico» (el de siempre), «Moderno» (paneles separados, esquinas
  redondeadas, botones planos) y «Estilo Mac» (más suave, pestañas tipo interruptor, azul de sistema). Solo cambia el
  aspecto de la ventana principal, no lo proyectado; se vuelve al clásico cuando se quiera.
- GOD'S FAM CHECK (botón «Check», Ctrl+K, menú Herramientas): comprueba el servicio antes del culto y lo separa en
  errores críticos, advertencias y recomendaciones, cada uno con su solución. Revisa: canciones (sin letra, secciones vacías,
  diapositivas largas, orden con secciones que no existen, posibles faltas usando las Biblias instaladas como diccionario),
  Biblia (traducciones, pasajes, Biblias dañadas o incompletas), imágenes y vídeos (que falten, que no se abran, formatos
  dudosos, que se reproduzcan de verdad, duplicados), pantallas y proyección, cámaras (conectadas, responden, imagen negra,
  resolución) y aceleración gráfica. Nunca cambia ni borra nada. Comprobación breve opcional al abrir, con aviso discreto.
- Vigilancia ligera del equipo: uso de CPU/GPU/RAM, temperatura de la placa (ACPI) y de la gráfica (nvidia-smi), retraso del
  programa y fotogramas perdidos en la proyección. Avisos laterales solo si el valor alto se mantiene; «No disponible» si
  Windows no da el dato. Límites configurables en Ajustes → Comprobación.
- Asistente «¿Qué canciones tenemos para hoy?» al abrir: buscar, elegir varias, ordenar, sin duplicados, confirmar y añadir
  al servicio en ese orden. «No volver a mostrar» y se reactiva en Ajustes → Comprobación.
- Temporizadores (Medios → Temporizadores): botón «+» con ventana de edición y vista previa en marcha. Tipos: cuenta atrás,
  hasta una hora, cronómetro y reloj. Siete estilos (simple, circular, reloj de agujas, barra, tarjetas, digital, puntos),
  letra, colores, texto de arriba y final, animación, y fondo propio de color liso o el de la pestaña Fondos («Temporizadores»).
  En directo: pausa, volver a empezar y ±1 minuto. Sin sonido y ligeros (un solo reloj por ventana, se redibuja una vez por segundo).
- Icono nuevo de la aplicación (corazón con corona de espinas), también en la barra de título.
- **Proyección real**: botón Proyectar (F5) abre la pantalla de proyección en el segundo monitor (o en ventana si solo hay uno).
- **Diapositivas** con ajuste automático del tamaño de letra, en Tahoma, iguales en la pantalla, Preparado, En directo, miniaturas y editor.
- **Preparado y En directo** con miniaturas: clic elige, doble clic o Intro envía a directo; flechas, Espacio y AvPág/RePág pasan diapositivas; B negro, W blanco, L logo, C limpiar.
- **Pestaña Biblia**: importar traducciones .ewb, ir a una referencia (Juan 3:16) o buscar palabras, elegir rangos con Mayús+clic, recientes y favoritos, añadir al servicio y proyectar. Estilo fijo con números de versículo y referencia abajo.
- **Editor de canciones por diapositivas**: botones Verso, Coro, Pre-coro, Puente, Intro, Final, Nueva diapositiva y Dividir cada N líneas, con vista previa grande y lista de diapositivas. Ctrl+S guarda; avisa si se cierra con cambios sin guardar.
- Acceso directo «GOD'S FAM» en el escritorio (`scripts/abrir-gods-fam.ps1`): actualiza desde GitHub, recompila si hace falta y abre la app.

- **Formato propio de Biblias (.gfb)**, cifrado: solo GOD'S FAM puede abrirlo. Las Biblias que se dejan en `%APPDATA%\GodsFam\bibles` se instalan solas al abrir el programa. Conversor: `npm run biblias:convertir`.
- **Botón Fondo** en la barra: desplegable con miniaturas de imágenes y vídeos de la biblioteca de medios; el fondo elegido se guarda. Los vídeos se reproducen en bucle en la proyección.
- **Biblioteca de medios** (pestañas Imágenes, Vídeos y Fondos): los archivos se enlazan desde su carpeta, no se copian. Se muestran con una dirección segura que solo da acceso a los archivos añadidos.
- Fuentes en directo (Medios → Fuentes): «Nueva fuente…» abre un editor con vista previa en vivo para elegir cualquier cámara o capturadora que Windows reconozca (también la cámara virtual de OBS y NVIDIA Broadcast), su entrada de sonido con medidor, resolución, imágenes por segundo, forma (automática, 16:9, 4:3), volumen y silencio. Clic = Preparado, doble clic = proyectar, clic derecho = editar / añadir al servicio / quitar. El dispositivo se recuerda por su id y, si cambia de puerto USB, por su nombre. Migración v9 (tabla `feeds`).
- Icono nuevo de la aplicación (corazón con corona de espinas, imagen del usuario), con versión simplificada para los tamaños pequeños. El logotipo de dentro del programa no cambia.
- Pantalla de inicio 16:9 al abrir el programa: logo con halo rojo, «GOD'S FAM», eslogan, «by Feray Asanov», versión, líneas diagonales y barra de carga. Se ve unos 4 s y el programa carga mientras tanto (primero se pinta la pantalla de inicio y después se abre la base de datos).
- La ventana del programa se puede hacer mucho más pequeña (mínimo 640 × 400); la barra se compacta en ventanas estrechas.
- Transición a una cámara sin pasar por negro: se mantiene lo anterior hasta que la cámara da imagen (máx. 3 s) y entonces se funde. Las vistas de una misma ventana comparten el flujo de la cámara.
- Por defecto, todo (imágenes y vídeos de Medios, fondos y fuentes) llena la pantalla de proyección sin deformar («Ampliar»). Se cambia por archivo o fuente con el clic derecho (Mantener / Estirar / Ampliar).
- Fuentes: al seleccionarla se ve en vivo en Preparado y en su miniatura; el editor muestra la imagen con la forma del proyector y el ajuste elegido. Nuevo ajuste «Ajuste» en el editor.
- Nueva subpestaña Medios → Temporizadores (se configurará más adelante).
- Arreglado: en «Elegir miniatura» (y en las miniaturas) los vídeos grandes se veían en negro. `gfmedia://` ahora sirve el archivo por trozos (cabecera Range, respuesta 206), así el vídeo puede saltar a cualquier momento sin leerlo entero. Comprobado con un MP4 real de 349 MB.
- Medios y Fondos, clic derecho en un archivo: **cambiar nombre** (se escribe en la propia miniatura; también F2), **elegir miniatura** de los vídeos (barra para escoger el fotograma) y **ajuste a la pantalla** con iconos: mantener / estirar / ampliar (normal: Medios mantener, Fondos ampliar), guardado por archivo. Clic derecho en el hueco: **iconos grandes / medianos / pequeños** (por defecto medianos, más pequeños que antes). Migración v8 `media.thumb_at / fit`, canal `media:update`.
- **Fuentes** (cámaras y capturas, Fase 4) pasa a ser una subpestaña del lateral de Medios.
- **Medios y Fondos son bibliotecas separadas**: lo que se añade en Medios no aparece en Fondos y al revés. En Medios, el clic derecho tiene **«Añadir a fondos»** (o «Ver en Fondos» si ya está); desde Fondos se elige si es fondo de canciones o versículos. Quitar de una no lo quita de la otra. Lo que ya había sigue en las dos (migración v7 `media.in_media / in_backgrounds`, canal `media:setLibrary`).
- **El servicio sigue al día de hoy**: al abrir el programa otro día, un servicio con nombre automático vacío pasa a la fecha de hoy; si tiene elementos, se crea uno nuevo para hoy y el anterior queda guardado (aviso en pantalla). Los nombres puestos a mano no se tocan (`src/shared/serviceDay.ts`).
- Vídeos de Medios: clic derecho con dos iconos, **una sola vez** (por defecto; al terminar se queda en el último fotograma) o **en bucle**; los vídeos en bucle llevan una marca. Se guarda por vídeo (migración v6 `media.loop`, canal `media:setLoop`). Arreglado: varios estilos nuevos usaban un color inexistente (`--accent`).
- **Imágenes y vídeos como elementos del servicio**: nueva pestaña **Medios** con Vídeos e Imágenes en un lateral (clic = Preparado, doble clic = proyectar, «Añadir al servicio», clic derecho para usarlo como fondo). Se proyectan a pantalla completa sin recortar. **Los vídeos suenan** (solo en la ventana de proyección; si está apagada, en En directo); los vídeos de fondo siguen siempre sin sonido. En directo: reproducir/pausa, volver a empezar, repetir y volumen (se recuerda). `Presentation.style 'media'`, `Slide.media`, `OutputState.video`.
- Pestañas de la biblioteca: Canciones, Biblia, Medios, Fondos, **Fuentes** (antes Cámaras), Presentaciones, Alertas.
- Ajustes → General: **posición del texto** arriba / centro (por defecto) / abajo, para canciones y versículos. «Arriba» deja libre el 42 % inferior (pantalla detrás del predicador). Ajuste `projection.textPos`, `TextLook.pos`, clases `pos-*`.
- Canciones: **orden al proyectar** (campo «Orden al proyectar» en el editor, con botones por sección): «Verso 1, Coro, Verso 2, Coro, Coro» repite secciones sin copiar la letra; vacío = como está escrita. Migración v5 (`songs.song_order`), `arrangeSlides` en `src/shared/slides.ts`.
- Preparado, En directo, miniaturas y editor toman **la forma real de la pantalla de proyección** (4:3, 16:9, 16:10…), también al cambiarla en Ajustes (`OutputStatus.width/height`, variable CSS `--out-ar`).
- Biblia: **botón lupa junto al cuadro de cita**. Por defecto el cuadro solo acepta citas (si escribes palabras e Intro, avisa y no busca nada: sin accidentes). La lupa pasa a buscar palabras dentro de los versículos; entonces el botón muestra una Biblia para volver a las citas. (`bibles:search` admite el modo `ref`/`words`/`auto`.)
- Biblia: con la pestaña abierta, **cualquier letra o número que se teclee va directo al cuadro de cita** (sin hacer clic en él), aunque esté elegido un versículo. Flechas, Espacio, Intro y Ctrl+… siguen igual.
- **Preparado y En directo, distribución clásica**: arriba la lista de todas las diapositivas con su texto completo, el número, un icono del fondo y una cabecera del color de su sección; abajo la salida pequeña con el título, «Diapositiva X de Y» y las flechas (En directo con Negro/Blanco/Limpiar). La junta entre lista y salida se arrastra y se recuerda.
- Editor: al **pegar una letra larga** (5 líneas o más) se **divide sola** en diapositivas, sin etiquetas: respeta las estrofas que ya vengan separadas y parte las largas en trozos parecidos de 2 a 4 líneas (`autoSplit` en `src/shared/slides.ts`). Ctrl+Z la deja como estaba.
- Miniaturas de diapositivas **más pequeñas** (caben más) con la letra a todo lo que da la miniatura.
- Barra: **Ajustes a la izquierda**; «Nuevo» pasa a llamarse «Nuevo servicio» y «Canción» «Nueva canción».
- Editor: las etiquetas **[Verso 1]**, **[Coro]**… van **de color dentro de la letra**; botón **«Función»** que etiqueta lo seleccionado (o la diapositiva del cursor) con un nombre de la lista o uno nuevo.
- Diapositivas con **color por sección** (verso azul, coro morado, pre-coro naranja, puente verde, intro/final gris) en Preparado, En directo y el editor.
- Editor de canciones: **Ctrl+Z deshace y Ctrl+Mayús+Z (o Ctrl+Y) rehace**, incluidos los botones de secciones, dividir y las mayúsculas automáticas.
- Biblia: el cuadro muestra la cita actual («Génesis 1:1») con el libro seleccionado para escribir encima; **clic derecho en una pestaña → Ocultar** (las traducciones ya no se borran desde la app); **engranaje** con Importar, mostrar libros, mostrar capítulos y traducciones ocultas; libros y capítulos ocultos por defecto (flechas ‹ › para cambiar de capítulo); columnas redimensionables.
- Editor de canciones: la junta entre la letra y la vista previa se arrastra y se recuerda.
- «Con sombra»: borde negro marcado y sombra dura abajo a la derecha (referencia del usuario).
- Fondos: cuadrícula de miniaturas iguales (4 por fila, con desplazamiento) y **clic derecho** sobre un fondo → «Establecer por defecto en canciones / en versículos / en ambos» (también en la biblioteca Fondos, con «Quitar de la biblioteca»). Prioridad: fondo de la diapositiva → fondo de la canción → fondo por defecto.
- Nuevo aspecto por defecto **«Con sombra»** (letra blanca gruesa con sombra, centrada; «Génesis 1:5 (RVA)» debajo a la derecha). Ajustes de **tamaño máximo de la letra** y **tamaño de la cita y la traducción**.
- Corregido: la ventana de proyección perdía el fondo propio de canciones/diapositivas, el aspecto y la traducción (no estaban en la validación del IPC).
- Las **canciones** usan el mismo aspecto que los versículos (Tahoma, blanca y gruesa con contorno, tamaño máximo 120).
- **Estilos de versículo** (Ajustes → General): «Con contorno» por defecto (letra blanca gruesa con contorno negro, «(RVR)» al final y la cita abajo a la derecha), «Limpio» y «Sobre franja oscura». Tahoma por defecto; la letra siempre lo más grande posible.
- Biblia: traducciones en **pestañas** (se ordenan arrastrándolas), la pestaña abre en **Génesis 1:1**, e Intro completa la cita («juan» → Juan 1:1 o donde se quedó la última vez; «juan 3» → Juan 3:1).
- **Proyectar al abrir** el programa si hay una segunda pantalla (Ajustes → Pantallas).
- El **fondo nuevo se ve primero en Preparado** y pasa a la pantalla con «Enviar a directo» o Intro.
- **Cita bíblica LIBRO CAPÍTULO:VERSÍCULO**: el libro se autocompleta al escribir, Espacio o → pasan de libro a capítulo y de capítulo a versículo, e Intro proyecta directamente.
- **Fondos como en EasyWorship 8**: fondo por defecto distinto para canciones y para la Biblia («Aplicar a» en el botón Fondo y en la pestaña Fondos), fondo propio de cada canción y de cada diapositiva desde el editor (migración v4). Prioridad: diapositiva → canción → general.
- **«Enviar a directo»** grande y rojo en el centro de la barra superior.
- **Mayúsculas automáticas** en el editor de canciones: palabras referidas a Dios y nombres bíblicos (Dios, Jesús, Espíritu Santo, Señor, Israel…) se corrigen solas al escribir o pegar. Lista ampliable y desactivable en Ajustes → Canciones.
- **Transiciones**: fundido cruzado entre diapositivas, canciones, versículos, fondos y Negro/Blanco/Logo, en la proyección y en En directo. Duración en Ajustes → General (por defecto 0,5 s).
- Lectura de Biblias .ewb del formato antiguo además del moderno.
- La proyección se abre a pantalla completa y sin bordes; con una sola pantalla, Esc vuelve al programa.
- Ningún texto del programa menciona otros programas de proyección.

### Corregido
- Las copias previas a una actualización de la base de datos ya no se borran solas; cada copia se comprueba al crearla.

### Cambiado
- La biblioteca de canciones ocupa todo el ancho; su letra se ve como diapositivas en Preparado y las acciones están en la barra de la biblioteca.

### Cambiado
- Interfaz con aspecto sólido de programa de escritorio: paneles pegados separados por juntas finas, esquinas rectas, filas densas, pestañas clásicas en la biblioteca y en los diálogos, botones y menús como los de Windows, barra de herramientas con iconos grandes y los controles de directo agrupados a la derecha (el botón Logo muestra el logotipo).
- El color solo transmite significado (azul = preparado, rojo = en directo y marca); el monitor «En directo» se ve atenuado mientras no se proyecta; lo pendiente aparece atenuado y los textos ya no mencionan fases internas.
- Documentación: máster actualizado (`ROADMAP.md`), versiones y actualizaciones (`docs/VERSIONES-Y-ACTUALIZACIONES.md`) y skills de Claude Code en `.claude/`.

## [0.1.0] — 2026-12-21 · Fase 1: Fundamentos

### Añadido
- Proyecto Electron 45 + React 19 + TypeScript + Vite (electron-vite).
- Ventana principal con barra de título propia, menús (Archivo, Editar, Ver, Insertar, Herramientas, Configuración, Ayuda), nombre del servicio, indicador de conexión y versión.
- Distribución de paneles redimensionables que recuerdan su tamaño: Servicio · Preparado · En directo · Biblioteca.
- Base de datos SQLite integrada (`node:sqlite`, sin módulos nativos) con migraciones versionadas, búsqueda FTS5 sin acentos y comprobación de integridad al iniciar.
- Copias de seguridad automáticas al iniciar (se conservan las 10 últimas) y manuales; copia previa a cada migración.
- Biblioteca de canciones: crear, editar, eliminar, buscar, favoritas, etiquetas y notas privadas.
- Servicios: servicio actual automático, renombrar, abrir anteriores, duplicar, eliminar; añadir, reordenar arrastrando, duplicar y quitar elementos.
- Configuración validada: pantalla de proyección y de escenario, copias, actualizaciones (opcional) y fuentes de proyección (Tahoma por defecto).
- Detección de monitores y aviso al conectar o desconectar uno.
- Seguridad: aislamiento de contexto, sandbox, sin Node en la interfaz, lista cerrada de canales IPC validados con zod, CSP estricta y bloqueo de navegación.
- Modo offline real: se bloquean las peticiones a Internet desde la interfaz y se desactiva el tráfico de fondo de Chromium.
- Registro de errores con rotación; módulos aislados con ErrorBoundary; recarga automática si la ventana se bloquea.
- Identidad visual con el logotipo oficial y borde blanco redondeado; icono de Windows con variante simplificada para 16–32 px.
- Interfaz en Arial, gris carbón (no negro).
- Versión portable para Windows x64 (ZIP). Instalador NSIS configurado; se compila en Windows con GitHub Actions.
- 14 pruebas unitarias y 13 pruebas de extremo a extremo sobre la app real.
