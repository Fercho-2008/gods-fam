import { useEffect, useState } from 'react'
import { RefreshCw, Volume2, VolumeX } from 'lucide-react'
import type { Feed, FeedAspect, FeedConfig, MediaFit } from '@shared/types'
import { api, errMsg } from '../../api'
import { Dialog } from '../../components/Dialog'
import { FeedVideo } from '../../components/FeedVideo'
import { DEFAULT_FIT } from '../media/MediaLibrary'
import { useApp } from '../../state/AppState'
import { feedsChanged, listDevices, openFeed, type Devices } from '../../state/feeds'

const EMPTY: FeedConfig = {
  videoDeviceId: null, videoLabel: '', audioDeviceId: null, audioLabel: '', width: null, height: null, fps: null, aspect: 'auto', volume: 1, muted: false
}
const RESOLUTIONS: [number, number][] = [[640, 480], [1280, 720], [1920, 1080], [2560, 1440], [3840, 2160]]
const FPS = [15, 24, 25, 30, 50, 60]

/**
 * Editor de fuentes: elige la cámara o capturadora (también la cámara virtual de OBS o NVIDIA Broadcast:
 * aparecen en la lista si su programa está abierto), su sonido, resolución, imágenes por segundo y forma.
 * La vista previa es en vivo; el sonido de la vista previa no se escucha (para no acoplar), se ve en el medidor.
 */
export function FeedEditor({ feed, onClose, onSaved }: { feed?: Feed; onClose(): void; onSaved?(f: Feed): void }): JSX.Element {
  const { run } = useApp()
  const [name, setName] = useState(feed?.name ?? '')
  const [cfg, setCfg] = useState<FeedConfig>(() => (feed ? { ...EMPTY, ...feed } : EMPTY))
  const [devs, setDevs] = useState<Devices>({ video: [], audio: [] })
  const [caps, setCaps] = useState<{ w: number; h: number; fps: number } | null>(null)
  const [err, setErr] = useState<string | null>(null)
  const [level, setLevel] = useState(0)
  const set = (p: Partial<FeedConfig>): void => setCfg((c) => ({ ...c, ...p }))

  const refresh = (): void =>
    void listDevices().then((d) => {
      setDevs(d)
      // nueva fuente: se propone el primer dispositivo
      setCfg((c) => (c.videoDeviceId || !d.video[0] ? c : { ...c, videoDeviceId: d.video[0].deviceId, videoLabel: d.video[0].label }))
      if (!feed) setName((n) => n || d.video[0]?.label || '')
    })
  useEffect(refresh, []) // eslint-disable-line react-hooks/exhaustive-deps

  // vista previa en vivo + medidor de sonido
  const key = `${cfg.videoDeviceId}|${cfg.audioDeviceId}|${cfg.width}|${cfg.height}|${cfg.fps}`
  useEffect(() => {
    if (!cfg.videoDeviceId) return
    let stream: MediaStream | null = null
    let ctx: AudioContext | null = null
    let raf = 0
    let alive = true
    setErr(null)
    openFeed(cfg, true)
      .then((s) => {
        if (!alive) return s.getTracks().forEach((t) => t.stop())
        stream = s
        const vt = s.getVideoTracks()[0]
        const c = vt?.getCapabilities?.()
        setCaps(c ? { w: c.width?.max ?? 0, h: c.height?.max ?? 0, fps: c.frameRate?.max ?? 0 } : null)
        if (s.getAudioTracks().length) {
          ctx = new AudioContext()
          const an = ctx.createAnalyser()
          an.fftSize = 512
          ctx.createMediaStreamSource(s).connect(an)
          const buf = new Uint8Array(an.fftSize)
          const tick = (): void => {
            an.getByteTimeDomainData(buf)
            let peak = 0
            for (const v of buf) peak = Math.max(peak, Math.abs(v - 128))
            setLevel(peak / 128)
            raf = requestAnimationFrame(tick)
          }
          tick()
        } else setLevel(0)
      })
      .catch((e: Error) => alive && setErr(e.message))
    return () => {
      alive = false
      cancelAnimationFrame(raf)
      void ctx?.close()
      stream?.getTracks().forEach((t) => t.stop())
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const resOptions = RESOLUTIONS.filter(([w, h]) => !caps?.w || (w <= caps.w && h <= caps.h))
  const fpsOptions = FPS.filter((f) => !caps?.fps || f <= Math.round(caps.fps))
  const save = (): void =>
    void run(async () => {
      // otra cámara: la miniatura fija de la anterior ya no vale (se saca otra sola al elegirla)
      const keep = cfg.videoDeviceId === feed?.videoDeviceId
      const f = await api('feeds:save', { ...cfg, thumb: keep ? cfg.thumb : undefined, name: name.trim() }, feed?.id)
      feedsChanged()
      onSaved?.(f)
      onClose()
    }, feed ? 'Fuente guardada' : 'Fuente creada')

  return (
    <Dialog
      title={feed ? `Editar fuente «${feed.name}»` : 'Nueva fuente'}
      wide
      onClose={onClose}
      footer={
        <>
          <button onClick={onClose}>Cancelar</button>
          <button className="primary" disabled={!name.trim() || !cfg.videoDeviceId} onClick={save}>Aceptar</button>
        </>
      }
    >
      <div className="feed-ed">
        <div className="feed-prev">
          {/* con la forma de la pantalla de proyección y el ajuste elegido: así se verá al proyectar */}
          <div className="feed-screen">
            {cfg.videoDeviceId && <FeedVideo src={cfg} />}
            {(err || !cfg.videoDeviceId) && <span className="feed-msg">{err ?? 'Elige un dispositivo de vídeo'}</span>}
          </div>
          <div className="feed-level" title="Nivel del sonido que llega (la vista previa no suena)">
            {cfg.audioDeviceId ? <Volume2 size={14} /> : <VolumeX size={14} />}
            <span className="bar"><span style={{ width: `${Math.round(Math.min(1, level * 1.6) * 100)}%` }} /></span>
          </div>
        </div>
        <div className="feed-form">
          <div className="field">
            <label htmlFor="feed-name">Nombre</label>
            <input id="feed-name" value={name} onChange={(e) => setName(e.target.value)} placeholder="Ej.: Cámara del púlpito" autoFocus />
          </div>
          <fieldset>
            <legend>Dispositivo</legend>
            <div className="field row">
              <label htmlFor="feed-dev">Vídeo</label>
              <select
                id="feed-dev"
                value={cfg.videoDeviceId ?? ''}
                onChange={(e) => {
                  const d = devs.video.find((x) => x.deviceId === e.target.value)
                  set({ videoDeviceId: d?.deviceId ?? null, videoLabel: d?.label ?? '', width: null, height: null, fps: null })
                  if (!feed && d) setName((n) => (!n || devs.video.some((x) => x.label === n) ? d.label : n))
                }}
              >
                <option value="">(sin asignar)</option>
                {devs.video.map((d, i) => (
                  <option key={d.deviceId} value={d.deviceId}>{d.label || `Cámara ${i + 1}`}</option>
                ))}
                {cfg.videoDeviceId && !devs.video.some((d) => d.deviceId === cfg.videoDeviceId) && <option value={cfg.videoDeviceId}>{cfg.videoLabel || 'Dispositivo desconectado'} (no conectado)</option>}
              </select>
              <button className="icon" onClick={refresh} title="Volver a buscar dispositivos (por ejemplo, si acabas de abrir OBS o conectar la capturadora)"><RefreshCw size={14} /></button>
            </div>
            <div className="field row">
              <label htmlFor="feed-aud">Sonido</label>
              <select
                id="feed-aud"
                value={cfg.audioDeviceId ?? ''}
                onChange={(e) => {
                  const d = devs.audio.find((x) => x.deviceId === e.target.value)
                  set({ audioDeviceId: d?.deviceId ?? null, audioLabel: d?.label ?? '' })
                }}
              >
                <option value="">Sin sonido</option>
                {devs.audio.map((d, i) => (
                  <option key={d.deviceId} value={d.deviceId}>{d.label || `Entrada de sonido ${i + 1}`}</option>
                ))}
              </select>
            </div>
            <p className="muted feed-help">
              Aparecen todas las cámaras y capturadoras conectadas. La cámara virtual de OBS solo sale con «Iniciar cámara virtual» pulsado en OBS, y NVIDIA Broadcast con su programa abierto. Si no la ves, pulsa el botón de volver a buscar.
            </p>
          </fieldset>
          <fieldset>
            <legend>Imagen</legend>
            <div className="field row">
              <label htmlFor="feed-res">Resolución</label>
              <select
                id="feed-res"
                value={cfg.width ? `${cfg.width}x${cfg.height}` : ''}
                onChange={(e) => {
                  const [w, h] = e.target.value ? e.target.value.split('x').map(Number) : [null, null]
                  set({ width: w, height: h })
                }}
              >
                <option value="">Automática</option>
                {resOptions.map(([w, h]) => (
                  <option key={w} value={`${w}x${h}`}>{w} × {h}</option>
                ))}
              </select>
              <select id="feed-fps" value={cfg.fps ?? ''} onChange={(e) => set({ fps: e.target.value ? Number(e.target.value) : null })} aria-label="Imágenes por segundo">
                <option value="">Auto</option>
                {fpsOptions.map((f) => (
                  <option key={f} value={f}>{f}</option>
                ))}
              </select>
              <span className="muted">img/s</span>
            </div>
            <div className="field row">
              <label htmlFor="feed-ar">Forma</label>
              <select id="feed-ar" value={cfg.aspect} onChange={(e) => set({ aspect: e.target.value as FeedAspect })}>
                <option value="auto">Automática (la de la cámara)</option>
                <option value="16:9">16:9 (panorámica)</option>
                <option value="4:3">4:3</option>
              </select>
            </div>
            <div className="field row">
              <label htmlFor="feed-fit">Ajuste</label>
              <select id="feed-fit" value={cfg.fit ?? DEFAULT_FIT} onChange={(e) => set({ fit: e.target.value as MediaFit })}>
                <option value="cover">Ampliar (llena la pantalla sin deformar)</option>
                <option value="contain">Mantener (se ve entera, con franjas)</option>
                <option value="fill">Estirar (llena deformando)</option>
              </select>
            </div>
          </fieldset>
          <fieldset>
            <legend>Sonido al proyectar</legend>
            <div className="field row">
              <label htmlFor="feed-vol">Volumen</label>
              <input id="feed-vol" type="range" min={0} max={100} value={Math.round(cfg.volume * 100)} onChange={(e) => set({ volume: Number(e.target.value) / 100 })} disabled={cfg.muted} />
              <span className="feed-num">{Math.round(cfg.volume * 100)}</span>
              <label className="check"><input type="checkbox" checked={cfg.muted} onChange={(e) => set({ muted: e.target.checked })} /> Silenciar</label>
            </div>
          </fieldset>
          {err && <p className="feed-err">{errMsg(err)}</p>}
        </div>
      </div>
    </Dialog>
  )
}
