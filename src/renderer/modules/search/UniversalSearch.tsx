import { useEffect, useMemo, useRef, useState } from 'react'
import { BookOpen, Bell, Film, Image, Music, Presentation as PresIcon, Search, Timer as TimerIcon, Video } from 'lucide-react'
import type { ServiceItem, ServiceItemInput } from '@shared/types'
import { alertConfig } from '../../state/alerts'
import { api } from '../../api'
import { useApp } from '../../state/AppState'
import { projection } from '../../state/projection'
import { itemToPresentation } from '../../state/loaders'
import './search.css'

type Kind = 'song' | 'bible' | 'image' | 'video' | 'presentation' | 'timer' | 'camera' | 'alert'
interface Hit {
  key: string
  kind: Kind
  title: string
  sub: string
  /** Lo que se añade al servicio (no existe en las alertas: se muestran al momento). */
  item?: ServiceItemInput
  alert?: () => void
}

const GROUP: Record<Kind, string> = {
  song: 'Canciones', bible: 'Biblia', image: 'Imágenes', video: 'Vídeos', presentation: 'Presentaciones', timer: 'Temporizadores', camera: 'Fuentes', alert: 'Alertas'
}
const ICON: Record<Kind, JSX.Element> = {
  song: <Music size={15} />, bible: <BookOpen size={15} />, image: <Image size={15} />, video: <Film size={15} />,
  presentation: <PresIcon size={15} />, timer: <TimerIcon size={15} />, camera: <Video size={15} />, alert: <Bell size={15} />
}
const ORDER: Kind[] = ['song', 'bible', 'presentation', 'video', 'image', 'timer', 'camera', 'alert']
const norm = (s: string): string => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()

/**
 * Buscar en todo (Ctrl+Espacio): canciones, versículos, medios, presentaciones, temporizadores, fuentes y alertas.
 * Intro = a Preparado · Mayús+Intro = añadir al servicio · Ctrl+Intro = proyectar ahora.
 */
export function UniversalSearch(): JSX.Element {
  const { setDialog, settings, service, setService, run, notify, selectItem } = useApp()
  const [q, setQ] = useState('')
  const [hits, setHits] = useState<Hit[]>([])
  const [sel, setSel] = useState(0)
  const [busy, setBusy] = useState(false)
  const input = useRef<HTMLInputElement>(null)
  const list = useRef<HTMLDivElement>(null)
  const seq = useRef(0)

  useEffect(() => {
    const text = q.trim()
    if (text.length < 2) {
      setHits([])
      return
    }
    const my = ++seq.current
    setBusy(true)
    const t = setTimeout(() => {
      void (async () => {
        const n = norm(text)
        const has = (s: string): boolean => norm(s).includes(n)
        const out: Hit[] = []
        const [songs, media, pres, timers, feeds, alerts, bibles] = await Promise.all([
          api('songs:list', { q: text, limit: 12 }).catch(() => []),
          api('media:list').catch(() => []),
          api('presentations:list').catch(() => []),
          api('timers:list').catch(() => []),
          api('feeds:list').catch(() => []),
          api('alerts:list').catch(() => []),
          api('bibles:list').catch(() => [])
        ])
        for (const s of songs) out.push({ key: `s${s.id}`, kind: 'song', title: s.title, sub: s.author || 'Canción', item: { kind: 'song', refId: s.id, title: s.title } })
        // Biblia: en la traducción que va primero en las pestañas (o la primera instalada)
        const order = settings?.bible.order ?? []
        const hidden = new Set(settings?.bible.hidden ?? [])
        const visible = bibles.filter((b) => !hidden.has(b.id))
        const bible = [...visible].sort((a, b) => (order.indexOf(a.id) + 1 || 999) - (order.indexOf(b.id) + 1 || 999))[0]
        if (bible) {
          const r = await api('bibles:search', bible.id, text, 'auto').catch(() => null)
          if (r?.kind === 'passage') {
            const p = r.passage
            out.push({ key: `b${p.reference}`, kind: 'bible', title: `${p.reference} (${p.bibleAbbrev})`, sub: p.verses.map((v) => v.text).join(' ').slice(0, 140), item: { kind: 'bible', title: `${p.reference} (${p.bibleAbbrev})`, data: { bibleId: p.bibleId, book: p.book, chapter: p.chapter, from: p.from, to: p.to } } })
          } else if (r?.kind === 'words') {
            for (const h of r.hits.slice(0, 10)) {
              const title = `${h.reference} (${bible.abbrev})`
              out.push({ key: `b${h.reference}`, kind: 'bible', title, sub: h.text.slice(0, 140), item: { kind: 'bible', title, data: { bibleId: bible.id, book: h.book, chapter: h.chapter, from: h.verse, to: h.verseTo } } })
            }
          }
        }
        for (const p of pres.filter((x) => has(x.name)).slice(0, 8)) out.push({ key: `p${p.id}`, kind: 'presentation', title: p.name, sub: `${p.slides} diapositivas`, item: { kind: 'presentation', refId: p.id, title: p.name } })
        for (const m of media.filter((x) => has(x.name)).slice(0, 12)) out.push({ key: `m${m.id}`, kind: m.kind, title: m.name, sub: m.kind === 'video' ? 'Vídeo' : 'Imagen', item: { kind: m.kind, refId: m.id, title: m.name } })
        for (const t of timers.filter((x) => has(x.name)).slice(0, 6)) out.push({ key: `t${t.id}`, kind: 'timer', title: t.name, sub: 'Temporizador', item: { kind: 'timer', refId: t.id, title: t.name } })
        for (const f of feeds.filter((x) => has(x.name)).slice(0, 6)) out.push({ key: `f${f.id}`, kind: 'camera', title: f.name, sub: 'Fuente en directo', item: { kind: 'camera', refId: f.id, title: f.name } })
        for (const a of alerts.filter((x) => has(x.name) || has(x.text)).slice(0, 6)) out.push({ key: `a${a.id}`, kind: 'alert', title: a.name, sub: a.text, alert: () => projection.showAlert(alertConfig(a)) })
        if (my !== seq.current) return
        out.sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind))
        setHits(out)
        setSel(0)
        setBusy(false)
      })()
    }, 180)
    return () => clearTimeout(t)
  }, [q, settings?.bible])

  useEffect(() => {
    list.current?.querySelector('.us-hit.sel')?.scrollIntoView({ block: 'nearest' })
  }, [sel])

  const close = (): void => setDialog(null)
  const present = async (h: Hit): Promise<ReturnType<typeof projection.get>['preview']> => {
    const fake: ServiceItem = { id: `search:${h.key}`, serviceId: '', position: 0, kind: h.item!.kind, refId: h.item!.refId ?? null, title: h.item!.title, data: h.item!.data ?? {} }
    const p = await itemToPresentation(fake, settings)
    return p ? { ...p, key: `search:${h.key}` } : null
  }
  const act = (h: Hit | undefined, how: 'prep' | 'add' | 'now'): void => {
    if (!h) return
    if (h.alert) {
      h.alert()
      notify(`Alerta en pantalla: ${h.title}`, 'info')
      return close()
    }
    if (how === 'add') {
      if (!service) return
      void run(async () => {
        const s = await api('services:addItem', service.id, h.item!)
        setService(s)
        selectItem(s.items[s.items.length - 1]?.id ?? null)
      }, `Añadido al servicio: ${h.title}`)
      return close()
    }
    void run(async () => {
      const p = await present(h)
      if (!p) throw new Error('No se puede mostrar este elemento')
      if (how === 'now') projection.showNow(p)
      else projection.setPreview(p)
    })
    close()
  }

  const grouped = useMemo(() => {
    const g: { kind: Kind; hits: { h: Hit; i: number }[] }[] = []
    hits.forEach((h, i) => {
      const last = g[g.length - 1]
      if (last?.kind === h.kind) last.hits.push({ h, i })
      else g.push({ kind: h.kind, hits: [{ h, i }] })
    })
    return g
  }, [hits])

  const onKey = (e: React.KeyboardEvent): void => {
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setSel((s) => Math.min(hits.length - 1, s + 1))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setSel((s) => Math.max(0, s - 1))
    } else if (e.key === 'Enter') {
      e.preventDefault()
      act(hits[sel], e.ctrlKey ? 'now' : e.shiftKey ? 'add' : 'prep')
    } else if (e.key === 'Escape') close()
  }

  return (
    <div className="us-back" data-modal-open onMouseDown={(e) => e.target === e.currentTarget && close()}>
      <div className="us" role="dialog" aria-label="Buscar en todo">
        <div className="us-bar">
          <Search size={18} />
          <input ref={input} autoFocus value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={onKey} placeholder="Busca canciones, versículos (Juan 3:16 o palabras), vídeos, imágenes, presentaciones…" />
          {busy && <span className="muted">Buscando…</span>}
        </div>
        <div className="us-list" ref={list}>
          {q.trim().length < 2 ? (
            <p className="us-help">Escribe al menos dos letras. <b>Intro</b> lo lleva a Preparado, <b>Mayús+Intro</b> lo añade al servicio y <b>Ctrl+Intro</b> lo proyecta al momento.</p>
          ) : !busy && hits.length === 0 ? (
            <p className="us-help">No se ha encontrado nada con «{q.trim()}».</p>
          ) : (
            grouped.map((g) => (
              <div key={g.kind} className="us-group">
                <div className="us-gh">{GROUP[g.kind]}</div>
                {g.hits.map(({ h, i }) => (
                  <div key={h.key} className={'us-hit' + (i === sel ? ' sel' : '')} onMouseEnter={() => setSel(i)} onClick={() => act(h, 'prep')} onDoubleClick={() => act(h, 'now')}>
                    <span className="ic">{ICON[h.kind]}</span>
                    <span className="tx"><b>{h.title}</b><small>{h.sub}</small></span>
                    {i === sel && (
                      <span className="acts">
                        {h.alert ? (
                          <button onClick={(e) => { e.stopPropagation(); act(h, 'now') }}>Mostrar alerta</button>
                        ) : (
                          <>
                            <button onClick={(e) => { e.stopPropagation(); act(h, 'add') }} disabled={!service}>Al servicio</button>
                            <button className="go-live" onClick={(e) => { e.stopPropagation(); act(h, 'now') }}>Proyectar</button>
                          </>
                        )}
                      </span>
                    )}
                  </div>
                ))}
              </div>
            ))
          )}
        </div>
      </div>
    </div>
  )
}
