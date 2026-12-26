/* Fondo «en línea» de GOD'S FAM MEDIA: se dibuja en vivo dentro de la proyección (marco aislado).
 * Decisión del usuario: solo funciona con Internet. Pregunta al programa cada 10 s; sin conexión deja de dibujar
 * y queda en negro. Ligero: 30 fotogramas por segundo, como mucho 1920 px de ancho, y se para si no se ve. */
;(() => {
  'use strict'
  const q = new URLSearchParams(location.search)
  const spec = q.get('d') || ''
  const m = /^([a-z0-9][a-z0-9-]{0,59})~(#[0-9a-f]{6}(?:,#[0-9a-f]{6}){0,5})$/.exec(spec)
  // diseños de prueba retirados en la rev 5: los fondos «en línea» ya creados con ellos siguen funcionando con su sustituto
  const ALIAS = { 'luces-de-gloria': 'heavenly-light', 'lluvia-de-luz': 'celestial-dust' }
  const id = m ? ALIAS[m[1]] || m[1] : ''
  const design = m && GF.designs.find((d) => d.id === id && d.period)
  const stops = m ? m[2].split(',') : []
  // los fondos con shader se calculan a 2/3 y se amplían: son suaves y así la tarjeta gráfica va desahogada en el culto
  GF.liveScale = 0.67
  const canvas = document.getElementById('c')
  const ctx = canvas.getContext('2d', { alpha: false })
  let online = false
  let raf = 0
  let last = 0
  let firstRev = null
  const t0 = performance.now()

  function size() {
    const r = Math.min(window.devicePixelRatio || 1, 2)
    let w = Math.round(canvas.clientWidth * r)
    let h = Math.round(canvas.clientHeight * r)
    if (w > 1920) {
      h = Math.round((h * 1920) / w)
      w = 1920
    }
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = Math.max(2, w)
      canvas.height = Math.max(2, h)
    }
  }
  function black() {
    ctx.fillStyle = '#000'
    ctx.fillRect(0, 0, canvas.width, canvas.height)
  }
  function frame(now) {
    raf = 0
    if (!online || !design || document.hidden) return
    if (now - last >= 1000 / 30 - 2) {
      last = now
      GF.drawFrame(design, ctx, canvas.width, canvas.height, (now - t0) / 1000, stops)
    }
    raf = requestAnimationFrame(frame)
  }
  function start() {
    if (!raf && online && design && !document.hidden) raf = requestAnimationFrame(frame)
  }
  async function check() {
    let ok = false
    try {
      ok = (await (await fetch('net', { cache: 'no-store' })).text()) === 'ok'
    } catch {
      ok = false
    }
    online = ok
    document.documentElement.dataset.online = ok ? '1' : '0'
    // si ha llegado un paquete MEDIA nuevo (diseños mejorados), la página se recarga sola con el dibujo nuevo
    try {
      const rev = (await (await fetch('paquete.json', { cache: 'no-store' })).json()).rev
      if (typeof rev === 'number') {
        if (firstRev === null) firstRev = rev
        else if (rev !== firstRev) return location.reload()
      }
    } catch {
      /* sin paquete.json (p. ej. en OBS): se actualiza al volver a abrir */
    }
    if (ok) start()
    else black()
  }
  new ResizeObserver(() => {
    size()
    if (!online) black()
  }).observe(canvas)
  document.addEventListener('visibilitychange', start)
  size()
  black()
  void check()
  setInterval(check, 10000)
})()
