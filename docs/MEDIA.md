# GOD'S FAM MEDIA — galería de fondos, temporizadores y vídeos

Pedido del usuario el 26-12-2026. Decisiones suyas: ventana propia tipo web (referencia: tiendas de fondos para
iglesias), pestañas **Temporizadores · Fondos fijos · Fondos móviles · Vídeos**, cada diseño lo hace Claude con código,
colores y ajustes propios de cada diseño (también **degradados**, que se ven en los círculos), vista previa con letra y
sin letra, calidad a elegir (720p / 1080p / 4K), **se descarga solo en el color elegido**, y **cualquier cambio de la
galería (diseños nuevos, aspecto, interfaz) llega por Internet sin publicar una versión del programa**.

## Cómo funciona

| Pieza | Dónde |
|---|---|
| Página de la galería, diseños, codificador de vídeo | `resources/media/` (index.html, app.css, app.js, core.js, designs/*.js) |
| Revisión del paquete | `resources/media/paquete.json` → `rev` (subirla en cada cambio) y `minApp` |
| Reglas puras (formato, rutas, elección) | `src/shared/shop.ts` |
| Paquete en uso, descarga y firma | `src/main/shop/catalog.ts` (`ShopCatalog`) |
| Ventana aislada, protocolo `gfshop://app/`, guardar | `src/main/shop/window.ts` (`MediaShop`) |
| API de la página (`window.gfShop`: info, check, save, onUpdated) | `src/preload/shop.ts` |
| Botón «Media» de la barra, aviso al guardar | `src/renderer/layout/Toolbar.tsx` (canal `shop:open`, evento `media:saved`) |
| Publicar por Internet | `scripts/media-paquete.mjs` + `.github/workflows/media.yml` |

- **Paquete MEDIA**: un JSON con todos los archivos de texto de la galería, firmado (Ed25519) con la misma clave que
  GOD'S FAM UPDATE. Se publica en la Release fija `media` (prerelease) de GitHub. El programa lo busca **solo al abrir
  la galería** (como mucho cada 10 min); lo guarda en `%APPDATA%\GodsFam\media-shop\` y lo usa si la firma es buena,
  `rev` es mayor que la que tiene y `minApp` ≤ versión del programa. Si la galería está abierta, se recarga sola.
- **Sin Internet**: se usa la última descargada o, si no hay, la que viene con el programa (`resources/media`).
- **Aislamiento**: la ventana no tiene Node ni `window.gf`; su CSP solo deja cargar su propio paquete; Internet
  bloqueado; sin cámara ni micrófono. Solo puede pedir lo de `window.gfShop`; `shop:save` valida tipo, tamaño
  (≤ 600 MB) y los primeros bytes del archivo (webm/png/jpg) antes de escribir en `media-shop\creaciones\` y añadirlo a
  la biblioteca.
- **Crear**: los diseños se dibujan en un canvas; «Descargar» crea el archivo con WebCodecs (VP9, o VP8 si no hay) y un
  empaquetador WebM propio con índice (se puede saltar dentro). Más rápido que en tiempo real y sin fotogramas
  perdidos aunque la gráfica sea modesta: 15 s a 720p en ~8 s en el PC de pruebas. Los fondos fijos se guardan en PNG.
  En el culto el resultado cuesta lo mismo que cualquier fondo de vídeo o imagen.
- **Cerrada = 0 consumo**: no hay nada en marcha hasta que se pulsa «Media»; la vista previa se para si la ventana
  no se ve.

## Fondos en línea (sin descargar)

Pedido del usuario: «también en línea, pero que si se va el Internet no funcionen».

- «Usar en línea» (solo fondos móviles) guarda en Fondos una imagen de muestra (960×540) con la marca
  `media.online = «diseño~#color,…»` (migración v15). La miniatura lleva un icono de nube (`.mthumb .film.cloud`).
- Al proyectarlo, `SlideView` → `LiveFrame` (`components/loadable.tsx`) mete `gfshop://app/live.html?d=…` en un marco
  aislado (otro origen, `sandbox`; la CSP solo deja meter `live.html` en ventanas de GOD'S FAM). En Preparado,
  miniaturas y el monitor En directo se ve la imagen de muestra (no gasta).
- `live.js` pregunta `gfshop://app/net` cada 10 s; el proceso principal comprueba Internet pidiendo la firma del paquete
  (como mucho cada 10 s y solo mientras haya un fondo en línea a la vista). Sin conexión: negro en ~6–18 s; vuelve solo.
- Coste medido a 1080p: GPU 13–18 % en vivo frente a ~8 % del mismo fondo descargado; procesador casi nada.
- `live.html` debe cargar los mismos diseños que `index.html` (lo comprueba una prueba).
- En External (OBS) «Igual que la proyección» también se mueve: el servidor externo sirve `/live/` (solo live.html, live.js,
  core.js y designs/*.js, más `/live/net`) y `setLiveSrc` en external.tsx apunta allí.

## Temporizadores

Cada estilo es un vídeo aparte (decisión del usuario): se elige color, minutos (1/2/3/5/10), texto («Empezamos en»)
y texto final («Bienvenidos»); se crea un vídeo de la cuenta atrás + 6 s de final y va a **Medios** (sin bucle).
`GF.countdown` (core.js) dibuja cifras y textos con el estilo de cada diseño (la cifra que cambia se funde).
Efectos de cine en `GF.fx` (capas fijas en caché, bokeh, resplandor, grano, viñeta). Tasa de bits más baja
(1080p 4,5 Mbps: 5 min ≈ 170 MB). En el PC de pruebas, 1 min de 1080p tarda ~65 s en crearse. 4K solo si cabe en 550 MB.
Diseños: Brasas, Ciudad en calma, Estelas (26-12-2026, referencia de estilo del usuario: temporizadores de cine con
fondo de ambiente y cifras con serifa; originales, sin copiar ninguno).

## Vídeos (bienvenida y avisos)

Diseños con `tab: 'videos'`, `scripts` (guiones con escenas `{ text, layout, icon, bg }`) y `length(opts)`.
El motor de tipografía en movimiento está en `kinetic.js` (bloques de texto del mismo ancho, iconos planos con
desgaste, transiciones franja/iris/barras, papel). En la ficha se elige guion y se cambia cada frase («/» parte la línea).
Sin música (decisión del usuario). Se guardan en Medios sin bucle. Primer diseño: **Papel** (26-12-2026).
Segundo diseño: **Retratos** (26-12-2026): duotono sobre fotos, palabras una a una (Bahnschrift) y la última en
Gabriola, morph entre escenas (la foto siguiente dentro de las letras, desenfoque con zoom, destello). Prepara las fotos
con `prepare(opts)` (`GF.renderVideo`/`renderImage` lo esperan).

### Fotos

Las apps ya instaladas solo aceptan archivos de texto en el paquete, así que cada foto va en `fotos/<nombre>.js` como
JPEG en base64 (`GF.photo(nombre, dataUri)`) y se carga solo cuando un diseño la pide (`GF.loadPhoto` /
`GF.getPhoto`). Fotos en gris, 1920×1080, calidad JPEG q5 (16 fotos = 2,7 MB en el paquete; límite 8 MB).
Origen: StockSnap.io, licencia CC0 (dominio público, sin atribución obligatoria), aprobadas por el usuario antes de
descargarlas: adoracion-escenario, amigos-caminando, mujer-orando, brazos-abiertos, amigos-puente, multitud-manos,
escenario-luces, mano-luz, manos-oracion, hombre-orando, manos-alzadas, publico-manos, biblia-abierta, biblia-mesa,
mujer-orando-pared, silueta-atardecer.

## Añadir un diseño

1. `resources/media/designs/<id>.js` con `GF.design({ id, tab, name, desc, period?, stillAt?, palettes, draw })`.
   `tab`: `temporizadores` | `fijos` | `moviles` | `videos`. Con `period` (segundos) es un fondo móvil que enlaza el final
   con el principio (usar `GF.phase(t, period)` y movimientos que den vueltas completas). `palettes`: `{ name, stops }`
   (un color = liso; varios = degradado). `draw(ctx, w, h, t, pal)`: `pal.at(x, alpha?)` da el color del degradado.
2. Añadir su `<script>` en `index.html` y en `live.html`, subir `rev` en `paquete.json`, probar y hacer push a `main`.

## Fondos móviles con shaders (rev 5)

- `GF.shader(src, period)` en `core.js` (no en un archivo aparte: el servidor de OBS solo sirve `core.js`, `live.*`,
  `kinetic.js` y `designs/*`). Un único contexto WebGL2 compartido; el diseño escribe `vec3 image(vec2 uv, vec2 p)`.
  Uniformes: `R` (tamaño), `T`, `PH` (fase 0..2π de la vuelta), `C[6]`/`N` (colores de la paleta; con «Personal»
  de 1-2 colores se completan hasta 3). Ayudas: `hash12`, `hash33`, `noise` (gradiente 3D), `fbm`, `pal`, `loopv`.
- Hash del ruido con permutación exacta (`mod 289`): los hash con `fract()` daban cortes rectos por redondeo en la GPU.
- Bucle de 15 s exacto (todo gira con `PH`): enlaza en vídeos de 15, 30 y 60 s. En línea se calcula a 2/3 (`GF.liveScale`).
- 12 diseños: Heavenly Light, Silk Flow, Liquid Glass, Celestial Dust, Aurora Sky, Ethereal Clouds, Golden Horizon,
  Sacred Geometry, Ocean Veil, Soft Prism, Luxury Ribbons, Living Marble. Cada uno 6 paletas + «Personal».
- Retirados Luces de gloria y Lluvia de luz (de prueba); `live.js` los redirige a Heavenly Light / Celestial Dust
  para que los fondos «en línea» ya creados sigan funcionando.
- Límite honesto: seda, cristal, cintas y mármol imitan materiales 3D; un render 3D real (p. ej. Blender, en un solo
  ordenador) daría más acabado, pero serían vídeos de 15-30 MB que no caben en el paquete (máx. 8 MB): irían como
  descargas aparte.
- Banco: `scratchpad/lab/fondos-bench.mjs` (ms por fotograma ya compilado, a tamaño real y a 2/3; diferencia t=0 / t=15).

## Estado (26-12-2026)

- ✅ Base: ventana, protocolo, paquete firmado, actualización en vivo y sin Internet, guardar en la biblioteca,
  botón «Media». Fondos móviles: 12 con shaders (rev 5) además de los de la galería.
- ✅ Pruebas: 8 unitarias (`tests/unit/shop.test.ts`), paso e2e, prueba manual con la clave real (rev 2 recibida en
  vivo, sigue sin Internet, galería aislada).
- ⏳ La Release `media` se crea la primera vez que se sube a `main` un cambio en `resources/media` (o a mano desde
  Actions → «Publicar galería MEDIA»). Hasta entonces se usa la galería del programa.
- ⏳ Temporizadores con diseño propio, vídeos de bienvenida/anuncios (textos, logo, fecha, música), más diseños.

## Rev 8 (27-12-2026): fondos 3D
- Ocho fondos móviles 3D (hyperdrive, chrome-storm, mechanical-pulse, solar-vortex, silk-cyclone, gravity-waves, portal-shift, energy-torrent). El usuario descartó Crystal Explosion y Morphing Geometry.
- Base común en core.js: `GF.GL3D` (cámara, estudio, `lit`, `finish` con zona de lectura y exposición 1,6: el usuario pidió brillo pero sin quemar, lleva letra encima), `U[64]` con `opts.uniforms`, `opts.live` (tamaño en línea propio) y `opts.blur` (desenfoque solo al crear el vídeo, `GF.rendering`).
- Todo depende de PH; lo que depende del número de pieza/marco usa múltiplos de TAU/NC para que el bucle de 30 s enlace. `durations: [30, 60]` en el diseño limita las duraciones de la galería.
- Coste en directo medido (en línea): 10-31 ms por fotograma. OJO: comprobar NaN en campos de altura (Gravity Waves daba aros negros por falsos choques).
- Galería: selector «Guardar en» Fondos/Medios (`st.lib`); el programa ya lo admitía (ShopSaveSchema).
