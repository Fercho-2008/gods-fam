/**
 * Ventana de la EXTERNAL PROJECTION (botón «External» de la barra): encender, dónde está el programa de directo,
 * estilos de serie, aspecto completo, qué sale, vista previa en vivo y los pasos para OBS, vMix, Streamlabs u otro.
 * Lo que se cambia se guarda al momento (no hay que repetirlo al reiniciar) y la página del directo lo recibe sola.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { Copy, FolderOpen, KeyRound, RadioTower } from 'lucide-react'
import { EXTERNAL_PRESETS, externalUrl, externalView, type ExternalConfig, type ExternalStatus, type ExternalView } from '@shared/external'
import type { OutputState } from '@shared/types'
import { api } from '../../api'
import { Dialog } from '../../components/Dialog'
import { useApp } from '../../state/AppState'
import { useProjection } from '../../state/projection'
import { mediaChanged, useMedia } from '../../state/media'
import { mediaThumb, ThumbSelect } from '../../components/ThumbSelect'
import { FONTS } from '../settings/SettingsDialog'
import { ExternalStage } from './ExternalStage'
import './external-dialog.css'

/** Texto de ejemplo para la vista previa cuando no hay nada en directo. */
const SAMPLE: ExternalView = {
  slide: { kind: 'bible', text: 'Y cuando llegó cerca de la ciudad, al verla, lloró sobre ella,', parts: [{ number: '41', text: 'Y cuando llegó cerca de la ciudad, al verla, lloró sobre ella,' }], ref: 'Lucas 19:41', abbrev: 'RVR', key: 'ejemplo' },
  alert: null,
  mirror: null
}

type Program = 'obs' | 'vmix' | 'streamlabs' | 'other'
const STEPS: Record<Program, { name: string; steps: string[] }> = {
  obs: {
    name: 'OBS Studio',
    steps: [
      'En OBS, en el recuadro «Fuentes» de la escena del directo, pulse «+» y elija «Navegador».',
      'Escriba un nombre (por ejemplo «Letra GOD\'S FAM») y pulse «Aceptar».',
      'En «URL» pegue el enlace de arriba (botón «Copiar enlace»). Ancho 1920 y alto 1080. Marque «Actualizar el navegador cuando la escena se active» y pulse «Aceptar».',
      'Coloque la fuente «Letra GOD\'S FAM» encima de la cámara en la lista de fuentes. Listo: la letra sale sola cuando proyecte.'
    ]
  },
  vmix: {
    name: 'vMix',
    steps: [
      'Pulse «Add Input» (Añadir entrada) y elija «Web Browser».',
      'Pegue el enlace de arriba en la dirección y elija 1920×1080. Pulse «OK».',
      'Ponga esa entrada en una capa de superposición (botón «1» de Overlay, o en «Multi View» de la cámara) para que quede encima.'
    ]
  },
  streamlabs: {
    name: 'Streamlabs Desktop',
    steps: [
      'En «Fuentes», pulse «+» y elija «Fuente de navegador».',
      'Pegue el enlace de arriba en «URL». Ancho 1920 y alto 1080. Pulse «Hecho».',
      'Arrastre la fuente encima de la cámara en la lista.'
    ]
  },
  other: {
    name: 'Otro programa',
    steps: [
      'Busque en su programa una fuente o entrada de tipo «Navegador», «Web», «Browser» o «HTML».',
      'Pegue el enlace de arriba y elija un tamaño de 1920×1080.',
      'Póngala encima de la cámara. El fondo es transparente: solo se ve la franja con la letra.'
    ]
  }
}

export function ExternalDialog(): JSX.Element {
  const { settings, updateSettings, setDialog, notify, run } = useApp()
  const c = settings!.external
  const [st, setSt] = useState<ExternalStatus | null>(null)
  const [prog, setProg] = useState<Program>('obs')
  const { items: media } = useMedia()
  /** Un archivo del ordenador que aún no está en la biblioteca: se añade a Fondos y se elige. */
  const fromPc = (): void =>
    void run(async () => {
      const added = await api('media:add', 'any', 'backgrounds', null)
      if (!added.length) return
      mediaChanged()
      set({ bgMediaId: added[0].id })
      notify(`Fondo de la franja: ${added[0].name} (también queda en Fondos)`)
    })
  const p = useProjection()
  // la vista previa es el mismo lienzo de 1920×1080, reducido al ancho del recuadro
  const box = useRef<HTMLDivElement>(null)
  const [scale, setScale] = useState(0.3)
  useEffect(() => {
    const el = box.current
    if (!el) return
    const ro = new ResizeObserver(() => setScale(el.clientWidth / 1920))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  useEffect(() => {
    let alive = true
    const load = (): void => void api('external:status').then((s) => alive && setSt(s)).catch(() => {})
    load()
    const t = setInterval(load, 1500)
    return () => {
      alive = false
      clearInterval(t)
    }
  }, [c.enabled, c.network, c.port])

  const set = (patch: Partial<ExternalConfig>): void => void updateSettings({ external: patch })
  const setShow = (k: keyof ExternalConfig['show'], v: boolean): void => set({ show: { ...c.show, [k]: v } })

  // vista previa: lo que está en directo ahora (o un ejemplo si no hay nada)
  const live = useMemo<ExternalView>(() => {
    const state: OutputState = { mode: p.mode, presentation: p.live, index: p.liveIndex, backgrounds: p.liveBackgrounds, transitionMs: p.transitionMs, alert: p.alert }
    const v = externalView(state, c)
    return v.slide || v.alert ? v : { ...SAMPLE, mirror: null }
  }, [p.mode, p.live, p.liveIndex, p.liveBackgrounds, p.transitionMs, p.alert, c])
  const isSample = live === SAMPLE || live.slide?.key === 'ejemplo'
  const bgItem = media.find((m) => m.id === c.bgMediaId)

  const ip = st?.addresses[0]?.ip
  // la clave la crea el proceso principal al elegir «Otro ordenador» (o al cambiarla): manda la del estado
  const url = externalUrl({ ...c, key: st?.key || c.key }, ip)
  const copy = (): void => {
    void navigator.clipboard.writeText(url).then(() => notify('Enlace copiado. Péguelo en su programa de directo.')).catch(() => notify('No se pudo copiar: selecciónelo y cópielo a mano.'))
  }
  const preset = EXTERNAL_PRESETS.find((x) => Object.entries(x.patch).every(([k, v]) => (c as unknown as Record<string, unknown>)[k] === v))?.id

  return (
    <Dialog title="External Projection · la letra para el directo" wide className="ex-dialog" onClose={() => setDialog(null)} footer={<button onClick={() => setDialog(null)}>Cerrar</button>}>
      <div className="exd">
        <div className="exd-left">
          <label className="exd-on">
            <input type="checkbox" checked={c.enabled} onChange={(e) => set({ enabled: e.target.checked })} />
            <b>Encender External Projection</b>
          </label>
          <p className="muted exd-state">
            <RadioTower size={14} />{' '}
            {!c.enabled ? 'Apagada. Al encenderla se queda encendida aunque cierre el programa.' : st?.error ? st.error : st?.running ? (st.clients ? `Encendida · ${st.clients === 1 ? '1 programa conectado' : `${st.clients} programas conectados`}` : 'Encendida · esperando al programa de directo') : 'Encendiendo…'}
          </p>

          <h4 className="rs-h">El programa de directo está en…</h4>
          <div className="exd-row">
            <label><input type="radio" checked={c.network === 'local'} onChange={() => set({ network: 'local' })} /> Este ordenador</label>
            <label><input type="radio" checked={c.network === 'lan'} onChange={() => set({ network: 'lan' })} /> Otro ordenador de la red</label>
          </div>
          <div className="exd-url">
            <input readOnly value={c.network === 'lan' && !ip ? 'Este ordenador no está conectado a ninguna red' : url} onFocus={(e) => e.currentTarget.select()} />
            <button className="primary" onClick={copy} disabled={(c.network === 'lan' && (!ip || !(st?.key || c.key))) || !!st?.error}><Copy size={14} /> Copiar enlace</button>
          </div>
          <label className="exd-port">Puerto
            <input type="number" min={1024} max={65535} defaultValue={c.port} key={c.port}
              onBlur={(e) => {
                const n = Math.round(Number(e.target.value))
                if (n >= 1024 && n <= 65535 && n !== c.port) set({ port: n })
                else e.target.value = String(c.port)
              }} />
            <span className="muted">Cámbielo solo si otro programa usa el {c.port}. Después copie el enlace otra vez.</span>
          </label>
          {c.network === 'lan' && (
            <p className="muted exd-small">
              El enlace lleva una clave: sin ella nadie más de la red puede verlo. Si el router cambia la dirección de este ordenador, copie el enlace otra vez (mejor: dele una dirección fija).{' '}
              <button className="ghost" onClick={() => void api('external:newKey').then(setSt)}><KeyRound size={13} /> Cambiar la clave</button>
            </p>
          )}

          <h4 className="rs-h">Estilo</h4>
          <div className="exd-presets">
            {EXTERNAL_PRESETS.map((x) => (
              <button key={x.id} className={'exd-preset' + (preset === x.id ? ' on' : '')} onClick={() => set(x.patch)}>
                <b>{x.name}</b>
                <span className="muted">{x.desc}</span>
              </button>
            ))}
          </div>

          {c.style === 'mirror' && (
            <label className="exd-check">
              <input type="checkbox" checked={c.mirrorBg === false} onChange={(e) => set({ mirrorBg: !e.target.checked })} />
              Sin fondo: solo la letra, con el fondo transparente (para ponerla encima de la cámara)
            </label>
          )}
          {c.style !== 'mirror' && (
            <>
              <h4 className="rs-h">Fondo de la franja</h4>
              <div className="exd-grid">
                <label>Fondo
                  <select value={c.bg} onChange={(e) => set({ bg: e.target.value as ExternalConfig['bg'] })}>
                    <option value="transparent">Transparente (solo la letra)</option>
                    <option value="color">Color liso</option>
                    <option value="media">Imagen o vídeo de la biblioteca</option>
                  </select>
                </label>
                {c.bg === 'color' && <label>Color<input type="color" value={c.bgColor} onChange={(e) => set({ bgColor: e.target.value })} /></label>}
                {c.bg === 'media' && (
                  <label>Archivo
                    <ThumbSelect
                      value={c.bgMediaId}
                      onChange={(id) => set({ bgMediaId: id })}
                      placeholder="Elige una imagen o un vídeo"
                      options={media.map((m) => ({ key: m.id, title: m.name, group: m.kind === 'video' ? 'Vídeos' : 'Imágenes', thumb: mediaThumb(m) }))}
                      footer={<button type="button" onClick={fromPc}><FolderOpen size={15} /> Elegir un archivo de mi PC…</button>}
                    />
                    <button type="button" className="exd-pc" onClick={fromPc} title="Busca una imagen o un vídeo en tu ordenador (se añade también a Fondos)"><FolderOpen size={14} /> De mi PC…</button>
                  </label>
                )}
                {c.bg !== 'transparent' && (
                  <label>Transparencia del fondo<input type="range" min={0} max={100} value={Math.round((1 - c.bgOpacity) * 100)} onChange={(e) => set({ bgOpacity: 1 - Number(e.target.value) / 100 })} /><span>{Math.round((1 - c.bgOpacity) * 100)} %</span></label>
                )}
                <label>Alto de la franja<input type="range" min={10} max={60} value={c.height} onChange={(e) => set({ height: Number(e.target.value) })} /><span>{c.height} %</span></label>
                <label>Posición
                  <select value={c.position} onChange={(e) => set({ position: e.target.value as ExternalConfig['position'] })}>
                    <option value="bottom">Abajo</option>
                    <option value="top">Arriba</option>
                  </select>
                </label>
              </div>

              <h4 className="rs-h">Marco de la franja</h4>
              <div className="exd-grid">
                <label>Marco
                  <select value={c.frame} onChange={(e) => set({ frame: e.target.value as ExternalConfig['frame'] })}>
                    <option value="none">Sin marco</option>
                    <option value="box">Borde completo</option>
                    <option value="lines">Línea arriba y abajo</option>
                    <option value="top">Solo línea arriba</option>
                    <option value="bottom">Solo línea abajo</option>
                  </select>
                </label>
                {c.frame !== 'none' && <label>Color del marco<input type="color" value={c.frameColor} onChange={(e) => set({ frameColor: e.target.value })} /></label>}
                {c.frame !== 'none' && <label>Grosor<input type="range" min={1} max={20} value={c.frameWidth} onChange={(e) => set({ frameWidth: Number(e.target.value) })} /><span>{c.frameWidth} px</span></label>}
                <label>Esquinas redondeadas<input type="range" min={0} max={60} value={c.frameRadius} onChange={(e) => set({ frameRadius: Number(e.target.value) })} /><span>{c.frameRadius ? c.frameRadius + ' px' : 'Rectas'}</span></label>
                <label>Separación de los bordes<input type="range" min={0} max={200} step={4} value={c.margin} onChange={(e) => set({ margin: Number(e.target.value) })} /><span>{c.margin ? c.margin + ' px' : 'Pegada al borde'}</span></label>
              </div>

              <h4 className="rs-h">Letra</h4>
              <div className="exd-grid">
                <label>Fuente
                  <select value={c.font} style={{ fontFamily: c.font }} onChange={(e) => set({ font: e.target.value })}>
                    {FONTS.map((f) => <option key={f} value={f} style={{ fontFamily: f }}>{f}</option>)}
                  </select>
                </label>
                <label>Tamaño máximo<input type="range" min={24} max={110} value={c.size} onChange={(e) => set({ size: Number(e.target.value) })} /><span>{c.size}</span></label>
                <label>Color<input type="color" value={c.color} onChange={(e) => set({ color: e.target.value })} /></label>
                <label>Efecto
                  <select value={c.effect} onChange={(e) => set({ effect: e.target.value as ExternalConfig['effect'] })}>
                    <option value="none">Ninguno</option>
                    <option value="shadow">Sombra</option>
                    <option value="shadowStrong">Sombra fuerte</option>
                    <option value="outline">Contorno negro</option>
                    <option value="outlineThick">Contorno grueso</option>
                    <option value="outlineShadow">Contorno + sombra</option>
                    <option value="glow">Halo oscuro</option>
                  </select>
                </label>
                <label>Cita del versículo
                  <select value={c.refPos} onChange={(e) => set({ refPos: e.target.value as ExternalConfig['refPos'] })}>
                    <option value="below">Debajo, centrada</option>
                    <option value="right">Abajo a la derecha</option>
                    <option value="inline">En la misma línea</option>
                  </select>
                </label>
                <label className="exd-check"><input type="checkbox" checked={c.bold} onChange={(e) => set({ bold: e.target.checked })} /> Negrita</label>
                <label className="exd-check"><input type="checkbox" checked={c.verseNumbers} onChange={(e) => set({ verseNumbers: e.target.checked })} /> Número del versículo</label>
              </div>
            </>
          )}

          <h4 className="rs-h">Qué sale</h4>
          <div className="exd-row">
            <label><input type="checkbox" checked={c.show.bible} onChange={(e) => setShow('bible', e.target.checked)} /> Versículos</label>
            <label><input type="checkbox" checked={c.show.song} onChange={(e) => setShow('song', e.target.checked)} /> Canciones</label>
            <label><input type="checkbox" checked={c.show.text} onChange={(e) => setShow('text', e.target.checked)} /> Textos</label>
            <label><input type="checkbox" checked={c.show.alert} onChange={(e) => setShow('alert', e.target.checked)} /> Alertas</label>
          </div>
          <p className="muted exd-small">Va sola: sale lo que se proyecta. Con Negro, Logo o Limpiar no sale ninguna letra (las alertas sí, como en la pantalla de la iglesia). Temporizadores, vídeos, imágenes y cámaras nunca salen.</p>
        </div>

        <div className="exd-right">
          <h4 className="rs-h">Vista previa {isSample ? '(ejemplo: no hay nada en directo)' : '(lo que está en directo)'}</h4>
          <div className="exd-preview" ref={box}>
            <div className="exd-scale" style={{ transform: `scale(${scale})` }}>
              <ExternalStage cfg={c} view={live} mediaUrl={(id) => `gfmedia://${id}/`} mediaKind={bgItem?.kind} />
            </div>
          </div>

          <h4 className="rs-h">Cómo ponerlo en su programa de directo</h4>
          <div className="tabs-h exd-tabs">
            {(Object.keys(STEPS) as Program[]).map((k) => <button key={k} className={prog === k ? 'on' : ''} onClick={() => setProg(k)}>{STEPS[k].name}</button>)}
          </div>
          <ol className="exd-steps">
            {!c.enabled && <li>Marque «Encender External Projection» (arriba a la izquierda).</li>}
            <li>Pulse «Copiar enlace».</li>
            {STEPS[prog].steps.map((s) => <li key={s}>{s}</li>)}
          </ol>
          <p className="muted exd-small">Solo hay que hacerlo una vez: GOD'S FAM y su programa de directo lo recuerdan. No necesita Internet (solo su programa, para emitir).</p>
        </div>
      </div>
    </Dialog>
  )
}
