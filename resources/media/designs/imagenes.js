/* GOD'S FAM MEDIA · Fondos fijos a partir de los móviles — cada fondo de «Fondos móviles» aparece también en
 * «Fondos fijos» como imagen (petición del usuario). Usa el mismo dibujo, congelado en su mejor instante (stillAt),
 * con los mismos colores. Se cargan después de todos los diseños: los fondos móviles nuevos salen solos aquí.
 * Solo en la galería (index.html): las imágenes no se usan «en línea». */
'use strict'
;(function () {
  for (const d of GF.designs.filter((x) => x.tab === 'moviles')) {
    GF.design({
      id: d.id + '-imagen',
      tab: 'fijos',
      name: d.name,
      desc: d.desc.replace(/\.$/, '') + '. Imagen fija.',
      palettes: d.palettes,
      // la galería busca los mejores instantes de este fondo y deja elegir (app.js, momentsOf)
      from: d.id,
      span: d.period,
      stillAt: d.stillAt || 0,
      draw: d.draw
    })
  }
})()
