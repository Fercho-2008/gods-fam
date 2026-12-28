import { Group, Panel, Separator, useDefaultLayout } from 'react-resizable-panels'
import { useEffect, useLayoutEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { Play, Scissors, Sparkles, SplitSquareVertical, Square, Tag } from 'lucide-react'
import { lyricsRanges, lyricsSelection, lyricsSlices, newMark, putMark, remapMotion, type MotionMark, type SongMotion } from '@shared/motion'
import { applyFormat, remapFormat, styleOf, trimFormat, type FormatPatch, type SlideBox, type SongFormat } from '@shared/format'
import { BoxEditor, FormatBar, type ShownStyle } from './FormatTools'
import { MotionPanel, type MotionDraft } from './MotionPanel'
import { ContextMenu } from '../media/MediaTile'
import { nextSectionLabel, remapSlideBackgrounds, songPresentation, splitEvery, lookOf, sectionKind, autoSplit, sectionNames, unknownOrderParts, arrangeSlides, applyTemplate, withCredits } from '@shared/slides'
import type { Song, SongBackgrounds } from '@shared/types'
import { resolverFor, useMedia } from '../../state/media'
import { useProjection } from '../../state/projection'
import { BackgroundSelect } from '../media/BackgroundSelect'
import { CAPS_SEPARATOR, buildCapsDict, capsAfterTyping, capsAll } from '@shared/autocaps'
import { api } from '../../api'
import { replaceWord, type Misspelling } from '@shared/check'
import { Dialog } from '../../components/Dialog'
import { SlideView } from '../../components/SlideView'
import { useApp } from '../../state/AppState'
import { useTemplates } from '../../state/templates'

const SECTIONS = ['Verso', 'Coro', 'Pre-coro', 'Puente', 'Intro', 'Final'] as const

type Fix = { word: string; suggestion: string }
/**
 * Corrector de la letra (sin Internet): el diccionario es el texto de las Biblias instaladas y las palabras de otras
 * canciones. Solo propone cambios seguros (tilde que falta o una letra cambiada); nada se cambia sin pulsar.
 */
function SpellBar({ text, onFix }: { text: string; onFix: (f: Fix[]) => void }): JSX.Element | null {
  const [list, setList] = useState<Fix[]>([])
  const [ignored, setIgnored] = useState<string[]>([])
  useEffect(() => {
    let alive = true
    const t = setTimeout(() => {
      api('songs:spelling', text)
        .then((r: Misspelling[]) => alive && setList(r.filter((m): m is Fix => !!m.suggestion)))
        .catch(() => alive && setList([]))
    }, 600)
    return () => {
      alive = false
      clearTimeout(t)
    }
  }, [text])
  const shown = list.filter((m) => !ignored.includes(m.word))
  if (!shown.length) return null
  return (
    <div className="se-spell" role="status">
      <span className="muted">Posibles faltas:</span>
      {shown.slice(0, 12).map((m) => (
        <span key={m.word} className="se-sp">
          <button className="ghost" onClick={() => onFix([m])} title={`Cambiar «${m.word}» por «${m.suggestion}» en toda la canción`}>
            <s>{m.word}</s> → <b>{m.suggestion}</b>
          </button>
          <button className="ghost icon" onClick={() => setIgnored((x) => x.concat(m.word))} title="Está bien escrita: no avisar" aria-label={`Ignorar ${m.word}`}>×</button>
        </span>
      ))}
      {shown.length > 1 && <button onClick={() => onFix(shown)}>Corregir todas</button>}
    </div>
  )
}

/** Número de diapositiva en la que está el cursor (para enseñarla en la vista previa). */
function slideAtCaret(lyrics: string, pos: number, total: number): number {
  const before = lyrics.slice(0, pos)
  const n = songPresentation({ id: 'x', title: '', lyrics: before }, 'Tahoma').slides.length
  const startsNew = /\n\s*\n\s*$/.test(before) || /\]\s*$/.test(before.trimEnd())
  return Math.max(0, Math.min(total - 1, startsNew ? n : n - 1))
}

/**
 * Editor de canciones por diapositivas:
 * a la izquierda la letra con botones para marcar secciones y cortar diapositivas,
 * a la derecha la vista previa grande y la lista de diapositivas resultante. Ctrl+S guarda.
 */
export function SongEditor(props: { song: Song | null; initialTitle?: string; onClose: () => void; onSaved: (s: Song) => void }): JSX.Element {
  const { run, settings, setDialog } = useApp()
  const s = props.song
  const [tab, setTab] = useState<'lyrics' | 'data'>('lyrics')
  const [title, setTitle] = useState(s?.title ?? props.initialTitle ?? '')
  const [author, setAuthor] = useState(s?.author ?? '')
  const [copyright, setCopyright] = useState(s?.copyright ?? '')
  const [ccli, setCcli] = useState(s?.ccli ?? '')
  const [tags, setTags] = useState((s?.tags ?? []).join(', '))
  const [lyrics, setLyrics] = useState(s?.lyrics ?? '')
  const [notes, setNotes] = useState(s?.notes ?? '')
  // Orden al proyectar por secciones («Verso 1, Coro, Verso 2, Coro»); vacío = como está escrita la letra.
  const [order, setOrder] = useState(s?.order ?? '')
  const [tpl, setTpl] = useState<string | null>(s?.templateId ?? null)
  const templates = useTemplates()
  const [every, setEvery] = useState(2)
  const [cur, setCur] = useState(0)
  const [busy, setBusy] = useState(false)
  const ta = useRef<HTMLTextAreaElement>(null)

  // Fondos propios: de toda la canción y de diapositivas concretas.
  const origBgs = s?.backgrounds ?? { song: null, slides: {} }
  const [bgs, setBgs] = useState<SongBackgrounds>(origBgs)
  const { items: media } = useMedia(undefined, 'backgrounds')
  const { backgrounds: defaults } = useProjection()
  const resolve = useMemo(() => resolverFor(new Map(media.map((m) => [m.id, m]))), [media])

  // GOD'S FAM MOTION: animaciones de fragmentos (la letra no se toca); el borrador del panel se ve en la vista previa
  const origMotion = s?.motion ?? { slides: {} }
  const [motion, setMotion] = useState<SongMotion>(origMotion)
  const [draft, setDraft] = useState<MotionDraft | null>(null)
  const [motionOpen, setMotionOpen] = useState(false)
  const [motionMsg, setMotionMsg] = useState('')
  const [menu, setMenu] = useState<{ x: number; y: number } | null>(null)
  // vista previa animada: se repite al cambiar algo del panel o al pulsar «Reproducir»
  const [playKey, setPlayKey] = useState(0)
  const [playing, setPlaying] = useState(false)
  const shownMotion = useMemo<SongMotion>(() => {
    if (!draft) return motion
    const k = String(draft.slide)
    const base = (motion.slides[k] ?? []).filter((x) => x !== draft.editing)
    return { slides: { ...motion.slides, [k]: putMark(base, draft.mark) } }
  }, [motion, draft])

  // Formato tipo procesador de textos (tamaño, color, negrita…) y cuadro del texto de cada diapositiva
  const origFormat = s?.format ?? { slides: {}, boxes: {} }
  const [format, setFormat] = useState<SongFormat>(origFormat)
  const [selRange, setSelRange] = useState<[number, number]>([0, 0])
  const preview = useRef<HTMLDivElement>(null)
  // lo seleccionado en la letra (con el ratón, el teclado o por código): los botones de formato se encienden con ello
  useEffect(() => {
    const on = (): void => {
      const el = ta.current
      if (el && document.activeElement === el) setSelRange((r) => (r[0] === el.selectionStart && r[1] === el.selectionEnd ? r : [el.selectionStart, el.selectionEnd]))
    }
    document.addEventListener('selectionchange', on)
    return () => document.removeEventListener('selectionchange', on)
  }, [])

  // texto y vista previa: el reparto se cambia arrastrando la junta y se recuerda
  const split = useDefaultLayout({ id: 'gf-song-editor', storage: localStorage })
  const pres = useMemo(
    () => withCredits(applyTemplate(songPresentation({ id: s?.id ?? 'nueva', title: title || 'Sin título', lyrics, author, copyright, backgrounds: bgs, motion: shownMotion, format }, settings?.projection.songFont ?? 'Tahoma', resolve, lookOf(settings?.projection)), templates.find((t) => t.id === tpl)), settings?.songs.showCredits),
    [settings?.songs.showCredits, tpl, templates, s?.id, title, lyrics, author, copyright, bgs, shownMotion, format, resolve, settings?.projection.songFont, settings?.projection.bibleStyle, settings?.projection.textMax, settings?.projection.refScale, settings?.projection.textPos]
  )
  const total = pres.slides.length
  const sections = useMemo(() => sectionNames(lyrics), [lyrics])
  const unknown = useMemo(() => (order.trim() ? unknownOrderParts(lyrics, order) : []), [lyrics, order])
  const arranged = useMemo(() => (order.trim() ? arrangeSlides(pres.slides, order).length : total), [pres, order, total])
  const shown = Math.min(cur, Math.max(0, total - 1))

  // Si al editar la letra una diapositiva cambia de número, su fondo la acompaña.
  const prevTexts = useRef(pres.slides.map((x) => x.text))
  useEffect(() => {
    const texts = pres.slides.map((x) => x.text)
    const old = prevTexts.current
    prevTexts.current = texts
    if (texts.length === old.length && texts.every((t, i) => t === old[i])) return
    if (Object.keys(bgs.slides).length) setBgs((b) => ({ ...b, slides: remapSlideBackgrounds(b.slides, old, texts) }))
    // las animaciones siguen a su fragmento; si el fragmento ya no existe, se quitan (nunca quedan rotas)
    if (Object.keys(motion.slides).length) setMotion((m) => remapMotion(m, old, texts))
    // el formato y el cuadro también siguen a su diapositiva y a su trozo de letra
    if (Object.keys(format.slides).length || Object.keys(format.boxes).length) setFormat((f) => remapFormat(f, old, texts))
    if (draft) setDraft(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pres.slides.map((x) => x.text).join('\u0000')])
  const setSlideBg = (i: number, id: string | null): void =>
    setBgs((b) => {
      const slides = { ...b.slides }
      if (id) slides[String(i)] = id
      else delete slides[String(i)]
      return { ...b, slides }
    })

  const syncCaret = (): void => {
    const el = ta.current
    if (el) setCur(slideAtCaret(el.value, el.selectionStart, total))
  }

  /** Cambia la letra y deja el cursor en `caret` (se coloca justo después de pintar, sin perder lo que se teclee). */
  const pendingCaret = useRef<number | null>(null)
  const sc = settings?.songs
  const caps = useMemo(() => (sc && !sc.autoCaps ? null : buildCapsDict(sc?.capsExtra, sc?.capsOff)), [sc])
  // Deshacer / rehacer propio (Ctrl+Z, Ctrl+Mayús+Z o Ctrl+Y): incluye los botones de secciones, dividir y las mayúsculas automáticas,
  // que el deshacer del sistema no recoge porque cambian el texto por código. Lo tecleado seguido se agrupa en un solo paso.
  const hist = useRef({ stack: [{ text: s?.lyrics ?? '', caret: 0 }], i: 0, at: 0 })
  const record = (text: string, caret: number, typing: boolean): void => {
    const h = hist.current
    if (h.stack[h.i].text === text) return
    const now = Date.now()
    h.stack = h.stack.slice(0, h.i + 1)
    if (typing && h.i > 0 && now - h.at < 900) h.stack[h.i] = { text, caret }
    else {
      h.stack.push({ text, caret })
      if (h.stack.length > 300) h.stack.shift()
      h.i = h.stack.length - 1
    }
    h.at = typing ? now : 0
  }
  const travel = (d: -1 | 1): void => {
    const h = hist.current
    const j = h.i + d
    if (j < 0 || j >= h.stack.length) return
    // lo que se estaba tecleando cuenta como un paso cerrado
    h.i = j
    h.at = 0
    const st = h.stack[j]
    const caret = d < 0 ? (h.stack[j + 1]?.caret ?? st.caret) : st.caret
    pendingCaret.current = Math.min(caret, st.text.length)
    setLyrics(st.text)
    setCur(slideAtCaret(st.text, Math.min(caret, st.text.length), songPresentation({ id: 'x', title: '', lyrics: st.text }, 'Tahoma').slides.length))
  }
  const apply = (text: string, caret: number): void => {
    record(text, caret, false)
    pendingCaret.current = caret
    setLyrics(text)
    setCur(slideAtCaret(text, caret, songPresentation({ id: 'x', title: '', lyrics: text }, 'Tahoma').slides.length))
  }
  useLayoutEffect(() => {
    const el = ta.current
    const caret = pendingCaret.current
    if (!el || caret == null) return
    pendingCaret.current = null
    el.focus()
    el.setSelectionRange(caret, caret)
  }, [lyrics])
  const insertSection = (name: string): void => {
    const el = ta.current
    const pos = el ? el.selectionStart : lyrics.length
    const before = lyrics.slice(0, pos).replace(/\s+$/, '')
    const after = lyrics.slice(pos).replace(/^\s+/, '')
    const head = before ? before + '\n\n' : ''
    const label = `[${nextSectionLabel(lyrics, name)}]\n`
    apply(head + label + after, (head + label).length)
  }

  // «Función»: pone una etiqueta (de la lista o nueva) al trozo seleccionado; queda como diapositiva propia.
  const backdrop = useRef<HTMLDivElement>(null)
  const [func, setFunc] = useState<{ name: string; from: number; to: number } | null>(null)
  const knownLabels = useMemo(
    () => [...new Set([...lyrics.matchAll(/^\s*\[([^\]\n]+)\]\s*$/gm)].map((m) => m[1].replace(/\s+\d+$/, '')))],
    [lyrics]
  )
  const openFunc = (): void => {
    if (func) return setFunc(null)
    const el = ta.current
    const from = el?.selectionStart ?? 0
    const to = el?.selectionEnd ?? 0
    // sin selección: se etiqueta la diapositiva (bloque) donde está el cursor
    if (from === to) {
      const start = Math.max(lyrics.lastIndexOf('\n\n', from - 1) + 2, 0)
      const endAt = lyrics.indexOf('\n\n', from)
      return setFunc({ name: '', from: start === 1 ? 0 : start, to: endAt < 0 ? lyrics.length : endAt })
    }
    setFunc({ name: '', from, to })
  }
  const applyFunc = (): void => {
    if (!func || !func.name.trim()) return
    const raw = func.name.trim().replace(/[[\]]/g, '')
    const name = raw.charAt(0).toUpperCase() + raw.slice(1)
    const label = nextSectionLabel(lyrics, name)
    // la selección pierde la etiqueta que ya tuviera delante
    let start = func.from
    const prevLine = /\n?\s*\[[^\]\n]+\]\s*\n?$/.exec(lyrics.slice(0, start))
    if (prevLine) start -= prevLine[0].length
    const before = lyrics.slice(0, start).replace(/\s+$/, '')
    const body = lyrics.slice(func.from, func.to).replace(/^\s*\[[^\]\n]+\]\s*\n/, '').trim()
    const after = lyrics.slice(func.to).replace(/^\s+/, '')
    const head = (before ? before + '\n\n' : '') + `[${label}]\n`
    apply(head + body + (after ? '\n\n' + after : ''), (head + body).length)
    setFunc(null)
  }

  const newSlide = (): void => {
    const el = ta.current
    const pos = el ? el.selectionStart : lyrics.length
    const before = lyrics.slice(0, pos).replace(/[ \t]+$/, '').replace(/\n+$/, '')
    const after = lyrics.slice(pos).replace(/^\s+/, '')
    apply(before + '\n\n' + after, before.length + 2)
  }

  // ------------------------------------------------------------------ GOD'S FAM MOTION
  const slideTexts = pres.slides.map((x) => x.text)
  const replay = (): void => {
    setPlaying(true)
    setPlayKey((k) => k + 1)
  }
  /** Animación ya puesta donde está el cursor (para cambiarla sin volver a seleccionar). */
  const markAtCaret = (pos: number): { slide: number; mark: MotionMark } | null => {
    for (const [k, marks] of Object.entries(motion.slides))
      for (const mk of marks) {
        const r = lyricsRanges(lyrics, { slides: { [k]: [mk] } })
        if (r.some((x) => pos >= x.from && pos <= x.to)) return { slide: Number(k), mark: mk }
      }
    return null
  }
  const openMotion = (): void => {
    setMenu(null)
    const el = ta.current
    const a = el?.selectionStart ?? 0
    const b = el?.selectionEnd ?? 0
    setMotionMsg('')
    if (a === b) {
      const hit = markAtCaret(a)
      if (hit) {
        setCur(hit.slide)
        setDraft({ slide: hit.slide, mark: hit.mark, editing: hit.mark })
        setMotionOpen(true)
        replay()
        return
      }
      // sin selección: se enseñan las animaciones de la diapositiva (si tiene) y se explica qué hacer
      setDraft(null)
      setMotionOpen(true)
      setMotionMsg('Selecciona con el ratón la palabra o la frase que quieres animar y pulsa otra vez «Animar texto».')
      return
    }
    const r = lyricsSelection(lyrics, a, b, (i) => slideTexts[i])
    if ('error' in r) {
      setDraft(null)
      setMotionOpen(true)
      setMotionMsg(r.error === 'several' ? 'Lo seleccionado está en varias diapositivas. Selecciona texto de una sola.' : 'Selecciona letra de la canción (las etiquetas como [Coro] no se pueden animar).')
      return
    }
    // si ya hay una animación justo en ese fragmento, se cambia esa
    const same = (motion.slides[String(r.slide)] ?? []).find((x) => x.start === r.start && x.end === r.end) ?? null
    setCur(r.slide)
    setDraft({ slide: r.slide, mark: same ?? newMark(settings?.motion.defaultFx ?? 'float', r), editing: same })
    setMotionOpen(true)
    replay()
  }
  const applyDraft = (): void => {
    if (!draft) return
    const k = String(draft.slide)
    setMotion((m) => ({ slides: { ...m.slides, [k]: putMark((m.slides[k] ?? []).filter((x) => x !== draft.editing), draft.mark) } }))
    setDraft(null)
    replay()
  }
  const removeMark = (mk: MotionMark): void => {
    const k = String(draft?.slide ?? shown)
    setMotion((m) => {
      const list = (m.slides[k] ?? []).filter((x) => x !== mk)
      const slides = { ...m.slides }
      if (list.length) slides[k] = list
      else delete slides[k]
      return { slides }
    })
    if (draft?.editing === mk) setDraft(null)
  }
  const motionRanges = useMemo(() => lyricsRanges(lyrics, motion), [lyrics, motion])
  const previewAnim = playing && settings ? { on: true, loop: settings.motion.continuous, max: settings.motion.maxMs } : null
  const curMarks = motion.slides[String(draft?.slide ?? shown)] ?? []

  // ------------------------------------------------------------------ formato de la letra (como en un procesador de textos)
  // los estilos de la letra ya son gruesos salvo «Limpio»: la negrita se cambia respecto a eso
  const baseBold = (pres.look?.variant ?? 'sombra') !== 'limpio'
  const slices = lyricsSlices(lyrics, selRange[0], selRange[1])
  const shownStyle: ShownStyle | null = (() => {
    const first = slices[0]
    if (!first) return null
    const st = styleOf(slideTexts[first.slide] ?? '', format.slides[String(first.slide)], first.start, first.end)
    return { bold: st.w ? st.w === 'bold' : baseBold, i: !!st.i, u: !!st.u, color: st.color, size: st.size }
  })()
  const applyFmt = (p: FormatPatch | 'bold' | 'clear'): void => {
    const el = ta.current
    const sl = lyricsSlices(lyrics, el?.selectionStart ?? selRange[0], el?.selectionEnd ?? selRange[1])
    if (!sl.length) return
    const patch: FormatPatch =
      p === 'clear' ? { w: null, i: null, u: null, color: null, size: null }
      : p === 'bold' ? (shownStyle?.bold ? { w: baseBold ? 'normal' : null } : { w: baseBold ? null : 'bold' })
      : p
    setFormat((f) => {
      const slides = { ...f.slides }
      for (const x of sl) {
        const k = String(x.slide)
        const marks = applyFormat(slideTexts[x.slide] ?? '', slides[k], x.start, x.end, patch)
        if (marks.length) slides[k] = marks
        else delete slides[k]
      }
      return { ...f, slides }
    })
    setCur(sl[0].slide)
  }
  const setSlideBox = (i: number, b: SlideBox | null): void =>
    setFormat((f) => {
      const boxes = { ...f.boxes }
      if (b) boxes[String(i)] = b
      else delete boxes[String(i)]
      return { ...f, boxes }
    })
  // «Aplicar el mismo diseño a todas»: el cuadro de esta diapositiva pasa a todas (sin cuadro propio = todas como siempre)
  const boxToAll = (): void => {
    const b = format.boxes[String(shown)]
    setFormat((f) => ({ ...f, boxes: b ? Object.fromEntries(pres.slides.map((_, i) => [String(i), { ...b }])) : {} }))
  }
  const fmtRanges = useMemo(() => lyricsRanges(lyrics, { slides: format.slides } as unknown as SongMotion), [lyrics, format.slides])

  const save = async (): Promise<void> => {
    if (!title.trim() || busy) {
      if (!title.trim()) setTab('data')
      return
    }
    setBusy(true)
    const input = {
      title,
      author: author.trim(),
      copyright: copyright.trim(),
      ccli: ccli.trim(),
      lyrics,
      notes,
      tags: tags.split(',').map((t) => t.trim()).filter(Boolean),
      order: order.trim(),
      templateId: tpl,
      backgrounds: { song: bgs.song, slides: Object.fromEntries(Object.entries(bgs.slides).filter(([k]) => Number(k) < total)) },
      motion: { slides: Object.fromEntries(Object.entries(motion.slides).filter(([k]) => Number(k) < total)) },
      format: trimFormat(format, total)
    }
    const saved = await run(() => (s ? api('songs:update', s.id, input) : api('songs:create', input)), s ? 'Canción guardada' : 'Canción creada')
    setBusy(false)
    if (saved) props.onSaved(saved)
  }

  const dirty =
    title !== (s?.title ?? '') || lyrics !== (s?.lyrics ?? '') || notes !== (s?.notes ?? '') || author !== (s?.author ?? '') ||
    copyright !== (s?.copyright ?? '') || ccli !== (s?.ccli ?? '') || tags !== (s?.tags ?? []).join(', ') ||
    JSON.stringify(bgs) !== JSON.stringify(origBgs) || order.trim() !== (s?.order ?? '') || tpl !== (s?.templateId ?? null) ||
    JSON.stringify(motion) !== JSON.stringify(origMotion) || JSON.stringify(format) !== JSON.stringify(origFormat)
  const close = (): void => {
    if (!dirty || confirm('Hay cambios sin guardar. ¿Cerrar el editor y descartarlos?')) props.onClose()
  }

  return (
    <Dialog
      title={s ? `Editar canción: ${s.title}` : 'Nueva canción'}
      onClose={close}
      className="song-editor"
      footer={
        <>
          <span className="muted" style={{ marginRight: 'auto' }}>
            {total === 1 ? '1 diapositiva' : `${total} diapositivas`}
            {order.trim() && arranged !== total ? ` (${arranged} al proyectar con el orden)` : ''} · Ctrl+S guarda
          </span>
          <button onClick={close}>Cancelar</button>
          <button className="primary" disabled={busy || !title.trim()} onClick={() => void save()}>Guardar</button>
        </>
      }
    >
      <div
        className="se"
        onKeyDown={(e) => {
          if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
            e.preventDefault()
            void save()
          }
          // Deshacer / rehacer de la letra (en los demás campos sigue el del sistema)
          const t = e.target as HTMLElement
          const inLyrics = t === ta.current || !/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)
          if (tab === 'lyrics' && inLyrics && (e.ctrlKey || e.metaKey) && !e.altKey) {
            const k = e.key.toLowerCase()
            if (k === 'z' || k === 'y') {
              e.preventDefault()
              e.stopPropagation()
              travel(k === 'y' || e.shiftKey ? 1 : -1)
            }
          }
        }}
      >
        <div className="se-title field">
          <label htmlFor="se-title">Título *</label>
          <input id="se-title" autoFocus={!s} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} />
        </div>
        <div className="tabs-h">
          <button className={tab === 'lyrics' ? 'on' : ''} onClick={() => setTab('lyrics')}>Letra y diapositivas</button>
          <button className={tab === 'data' ? 'on' : ''} onClick={() => setTab('data')}>Datos y notas</button>
        </div>

        {tab === 'lyrics' ? (
          <Group orientation="horizontal" className="se-main" id="gf-song-editor" defaultLayout={split.defaultLayout} onLayoutChanged={split.onLayoutChanged}>
            <Panel id="lyrics" defaultSize="45" minSize="25" className="se-left">
              <div className="se-tools" role="toolbar" aria-label="Secciones" onMouseDown={(e) => (e.target as HTMLElement).closest('button') && e.preventDefault()}>
                <span className="muted">Insertar:</span>
                {SECTIONS.map((n) => (
                  <button key={n} onClick={() => insertSection(n)} title={`Marca aquí el comienzo de «${nextSectionLabel(lyrics, n)}»`}>{n}</button>
                ))}
                <button
                  className={'se-func-btn' + (func ? ' on' : '')}
                  onClick={openFunc}
                  title="Selecciona un trozo de la letra y pulsa aquí para ponerle una etiqueta (Coro, Puente… o una nueva)"
                >
                  <Tag size={14} /> Función
                </button>
                <button
                  className={'se-motion-btn' + (motionOpen ? ' on' : '')}
                  onClick={openMotion}
                  title="GOD'S FAM MOTION: selecciona una palabra o frase y pulsa aquí para animarla"
                >
                  <Sparkles size={14} /> Animar texto
                </button>
                <span className="tool-sep" />
                <button onClick={newSlide} title="Corta la diapositiva donde está el cursor (equivale a dejar una línea en blanco)">
                  <Scissors size={14} /> Nueva diapositiva
                </button>
                <span className="tool-sep" />
                <button onClick={() => apply(splitEvery(lyrics, every), 0)} title="Rehace las diapositivas para que cada una tenga como mucho ese número de líneas">
                  <SplitSquareVertical size={14} /> Dividir cada
                </button>
                <select value={every} onChange={(e) => setEvery(Number(e.target.value))} aria-label="Líneas por diapositiva">
                  {[1, 2, 3, 4, 5, 6].map((n) => <option key={n} value={n}>{n} {n === 1 ? 'línea' : 'líneas'}</option>)}
                </select>
              </div>
              <FormatBar style={shownStyle} enabled={slices.length > 0} onApply={applyFmt} />
              {func && (
                <div className="se-func">
                  <span>Etiquetar lo seleccionado como:</span>
                  <input
                    autoFocus
                    list="se-func-names"
                    value={func.name}
                    placeholder="Coro, Verso, Final, Interludio…"
                    onChange={(e) => setFunc({ ...func, name: e.target.value })}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault()
                        applyFunc()
                      } else if (e.key === 'Escape') {
                        e.stopPropagation()
                        setFunc(null)
                        ta.current?.focus()
                      }
                    }}
                    aria-label="Nombre de la etiqueta"
                  />
                  <datalist id="se-func-names">
                    {[...new Set([...SECTIONS, ...knownLabels])].map((n) => <option key={n} value={n} />)}
                  </datalist>
                  <button className="primary" onClick={applyFunc} disabled={!func.name.trim()}>Etiquetar</button>
                  <button onClick={() => { setFunc(null); ta.current?.focus() }}>Cancelar</button>
                </div>
              )}
              <div className="se-lyrics-wrap">
              {/* fondo con las etiquetas [Verso 1], [Coro]… coloreadas, exactamente debajo del texto */}
              <div className="se-backdrop" ref={backdrop} aria-hidden>
                {(() => {
                  let pos = 0
                  return lyrics.split('\n').map((line, i) => {
                    const from = pos
                    pos += line.length + 1
                    const m = /^(\s*)(\[[^\]\n]+\])(\s*)$/.exec(line)
                    const k = m ? sectionKind(m[2].slice(1, -1)) : null
                    // fragmentos animados (MOTION): subrayados en el texto, sin cambiarlo
                    const rs = m ? [] : [...motionRanges.map((r) => ({ ...r, c: 'mo-mark' })), ...fmtRanges.map((r) => ({ ...r, c: 'fmt-mark' }))].filter((r) => r.to > from && r.from < from + line.length).sort((x, y) => x.from - y.from)
                    let body: ReactNode = line
                    if (rs.length) {
                      const parts: ReactNode[] = []
                      let at = 0
                      rs.forEach((r, j) => {
                        const a = Math.max(at, r.from - from)
                        const b = Math.min(line.length, r.to - from)
                        if (b <= a) return
                        if (a > at) parts.push(line.slice(at, a))
                        parts.push(<mark key={j} className={r.c}>{line.slice(a, b)}</mark>)
                        at = b
                      })
                      if (at < line.length) parts.push(line.slice(at))
                      body = parts
                    }
                    return (
                      <span key={i}>
                        {m ? <>{m[1]}<mark className={'sec-' + k}>{m[2]}</mark>{m[3]}</> : body}
                        {'\n'}
                      </span>
                    )
                  })
                })()}
                {' '}
              </div>
              <textarea
                ref={ta}
                onScroll={(e) => {
                  if (backdrop.current) backdrop.current.scrollTop = e.currentTarget.scrollTop
                }}
                className="se-lyrics"
                aria-label="Letra"
                value={lyrics}
                onChange={(e) => {
                  const el = e.target
                  let v = el.value
                  const ie = e.nativeEvent as InputEvent
                  if (caps) {
                    if (ie.inputType === 'insertFromPaste') v = capsAll(v, caps)
                    else if (ie.inputType === 'insertLineBreak' || (ie.inputType === 'insertText' && ie.data && CAPS_SEPARATOR.test(ie.data)))
                      v = capsAfterTyping(v, el.selectionStart - 1, caps)
                  }
                  // la corrección no cambia la longitud: el cursor se queda en su sitio
                  if (v !== el.value) pendingCaret.current = el.selectionStart
                  // pegar o una corrección de mayúsculas es un paso propio; teclear seguido se agrupa
                  record(v, el.selectionStart, ie.inputType === 'insertText' || ie.inputType?.startsWith('delete'))
                  setLyrics(v)
                  setCur(slideAtCaret(v, el.selectionStart, songPresentation({ id: 'x', title: '', lyrics: v }, 'Tahoma').slides.length))
                }}
                onPaste={(e) => {
                  // Letra larga pegada: se divide sola en diapositivas (sin etiquetas, en trozos parecidos)
                  const text = e.clipboardData.getData('text/plain')
                  if (text.split('\n').filter((l) => l.trim()).length < 5) return
                  e.preventDefault()
                  const el = e.currentTarget
                  const a = el.selectionStart
                  const b = el.selectionEnd
                  const split = autoSplit(caps ? capsAll(text, caps) : text)
                  const before = lyrics.slice(0, a).replace(/\s+$/, '')
                  const after = lyrics.slice(b).replace(/^\s+/, '')
                  const head = before ? before + '\n\n' : ''
                  apply(head + split + (after ? '\n\n' + after : ''), (head + split).length)
                }}
                onClick={syncCaret}
                onKeyUp={syncCaret}
                onKeyDown={(e) => {
                  // Ctrl+B / Ctrl+I / Ctrl+U como en un procesador de textos
                  if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey) return
                  const k = e.key.toLowerCase()
                  if (k !== 'b' && k !== 'i' && k !== 'u') return
                  e.preventDefault()
                  e.stopPropagation()
                  if (k === 'b') applyFmt('bold')
                  else if (k === 'i') applyFmt({ i: !shownStyle?.i || null })
                  else applyFmt({ u: !shownStyle?.u || null })
                }}
                onContextMenu={(e) => {
                  e.preventDefault()
                  setMenu({ x: e.clientX, y: e.clientY })
                }}
                spellCheck={false}
                placeholder={'Escribe o pega la letra.\n\nUna línea en blanco crea una diapositiva nueva.\nUsa los botones de arriba para marcar Verso, Coro, Puente…'}
                autoFocus={!!s}
              />
              </div>
              <SpellBar text={`${title}\n${lyrics}`} onFix={(fixes) => {
                let t = title
                let l = lyrics
                for (const f of fixes) {
                  t = replaceWord(t, f.word, f.suggestion)
                  l = replaceWord(l, f.word, f.suggestion)
                }
                if (t !== title) setTitle(t)
                if (l !== lyrics) apply(l, Math.min(ta.current?.selectionStart ?? l.length, l.length))
              }} />
              {menu && (
                <ContextMenu
                  at={menu}
                  onClose={() => setMenu(null)}
                  items={[
                    { label: 'Cortar', onClick: () => { ta.current?.focus(); document.execCommand('cut') } },
                    { label: 'Copiar', onClick: () => { ta.current?.focus(); document.execCommand('copy') } },
                    { label: 'Pegar', onClick: () => { ta.current?.focus(); document.execCommand('paste') } },
                    { label: '✦ Animar texto…', onClick: openMotion }
                  ]}
                />
              )}
              <div className="se-order">
                <label htmlFor="se-order">Orden al proyectar</label>
                <input
                  id="se-order"
                  value={order}
                  onChange={(e) => setOrder(e.target.value)}
                  placeholder="Vacío = como está escrita · p. ej. Verso 1, Coro, Verso 2, Coro, Coro"
                  title="Escribe las secciones separadas por comas (se pueden repetir) o pulsa sus botones"
                />
                {order && <button onClick={() => setOrder('')} title="Volver al orden en que está escrita la letra">Quitar</button>}
                <div className="se-order-chips">
                  {sections.length === 0 ? (
                    <span className="muted">Marca las partes con Verso, Coro… para poder ordenarlas y repetirlas.</span>
                  ) : (
                    <>
                      <span className="muted">Añadir:</span>
                      {sections.map((n) => (
                        <button key={n} className={'chip sec-' + (sectionKind(n) ?? 'otra')} onClick={() => setOrder((o) => (o.trim() ? o.replace(/[\s,]+$/, '') + ', ' : '') + n)}>
                          {n}
                        </button>
                      ))}
                    </>
                  )}
                  {unknown.length > 0 && <span className="se-order-warn">No existe en la letra: {unknown.join(', ')}</span>}
                </div>
              </div>
              <div className="se-order se-tpl">
                <label htmlFor="se-tpl">Plantilla</label>
                <select id="se-tpl" value={tpl ?? ''} onChange={(e) => setTpl(e.target.value || null)}>
                  <option value="">General (Ajustes)</option>
                  {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
                <button onClick={() => setDialog('templates')} title="Crear o cambiar plantillas">Plantillas…</button>
              </div>
              <div className="se-help muted">Línea en blanco = diapositiva nueva · Al pegar una letra larga se divide sola · Las etiquetas como [Coro] no se proyectan.</div>
            </Panel>
            <Separator />
            <Panel id="preview" defaultSize="55" minSize="30" className="se-right">
              {motionOpen && (
                <>
                  <MotionPanel
                    draft={draft}
                    slideMarks={curMarks}
                    onChange={(mk) => {
                      setDraft((d) => (d ? { ...d, mark: mk } : d))
                      replay()
                    }}
                    onSave={applyDraft}
                    onRemove={removeMark}
                    onCancel={() => {
                      setDraft(null)
                      setMotionOpen(false)
                      setMotionMsg('')
                    }}
                    onEdit={(mk) => {
                      setMotionMsg('')
                      setDraft({ slide: draft?.slide ?? shown, mark: mk, editing: mk })
                      replay()
                    }}
                  />
                  {motionMsg && <div className="mp-msg">{motionMsg}</div>}
                </>
              )}
              <div className="se-preview" ref={preview}>
                {total > 0 ? <SlideView key={playKey} presentation={pres} index={shown} backgrounds={defaults} animate={previewAnim} /> : <div className="se-empty">La vista previa aparecerá al escribir la letra</div>}
                {total > 0 && !motionOpen && (
                  <BoxEditor
                    host={preview}
                    box={format.boxes[String(shown)]}
                    slideKey={`${shown}:${pres.look?.variant}:${pres.look?.pos}:${playKey}:${total}`}
                    onChange={(b) => setSlideBox(shown, b)}
                  />
                )}
              </div>
              {(motionOpen || curMarks.length > 0) && total > 0 && (
                <div className="se-motion-play">
                  <button onClick={replay} title="Ver la animación otra vez"><Play size={13} /> Reproducir</button>
                  <button onClick={() => setPlaying(false)} disabled={!playing} title="Ver la diapositiva sin animar (para comparar)"><Square size={12} /> Sin animar</button>
                  {settings && !settings.motion.enabled && <span className="muted">MOTION está apagado en Configuración: en la proyección se verá sin animar.</span>}
                </div>
              )}
              <div className="se-caption">
                {total > 0 ? <>Diapositiva {shown + 1} de {total}{pres.slides[shown]?.label ? ` · ${pres.slides[shown].label}` : ''}</> : 'Sin diapositivas'}
                {total > 0 && !motionOpen && (
                  <span className="se-boxbar">
                    <span className="muted">{format.boxes[String(shown)] ? 'Cuadro del texto movido' : 'Arrastra el cuadro para mover el texto'}</span>
                    <button className="se-box-reset" disabled={!format.boxes[String(shown)]} onClick={() => setSlideBox(shown, null)} title="Vuelve a poner el texto donde va siempre">Restablecer</button>
                    <button className="se-box-all" onClick={boxToAll} disabled={total < 2} title="Pone el cuadro de esta diapositiva en todas las de la canción">Aplicar el mismo diseño a todas</button>
                  </span>
                )}
              </div>
              <div className="se-bgs" hidden={motionOpen}>
                <BackgroundSelect
                  id="se-bg-slide"
                  label={`Fondo de la diapositiva ${total ? shown + 1 : ''}`}
                  value={bgs.slides[String(shown)] ?? null}
                  items={media}
                  defaultLabel="El de la canción"
                  onChange={(id) => setSlideBg(shown, id)}
                  disabled={total === 0}
                />
                <BackgroundSelect
                  id="se-bg-song"
                  label="Fondo de toda la canción"
                  value={bgs.song}
                  items={media}
                  defaultLabel="El general de canciones"
                  onChange={(id) => setBgs((b) => ({ ...b, song: id }))}
                />
              </div>
              <div className="thumbs prep se-thumbs" role="listbox" aria-label="Diapositivas de la canción">
                {pres.slides.map((sl, i) => (
                  <button key={i} role="option" aria-selected={i === shown} className={`thumb${i === shown ? ' cur' : ''}`} onClick={() => setCur(i)}>
                    <SlideView presentation={pres} index={i} backgrounds={defaults} thumb />
                    <span className={'cap' + (sectionKind(sl.label) ? ' sec-' + sectionKind(sl.label) : '')}><b>{i + 1}</b>{sl.label && <span>{sl.label}</span>}{bgs.slides[String(i)] && <span className="own-bg" title="Tiene fondo propio">fondo propio</span>}</span>
                  </button>
                ))}
              </div>
            </Panel>
          </Group>
        ) : (
          <div className="se-data">
            <div className="grid2">
              <div className="field"><label htmlFor="se-author">Autor</label><input id="se-author" value={author} onChange={(e) => setAuthor(e.target.value)} maxLength={200} /></div>
              <div className="field"><label htmlFor="se-copy">Copyright</label><input id="se-copy" value={copyright} onChange={(e) => setCopyright(e.target.value)} maxLength={300} /></div>
              <div className="field"><label htmlFor="se-ccli">CCLI</label><input id="se-ccli" value={ccli} onChange={(e) => setCcli(e.target.value)} maxLength={40} /></div>
              <div className="field"><label htmlFor="se-tags">Etiquetas (separadas por comas)</label><input id="se-tags" value={tags} onChange={(e) => setTags(e.target.value)} placeholder="adoración, navidad, santa cena" /></div>
            </div>
            <div className="field">
              <label htmlFor="se-notes">Notas privadas (nunca se proyectan)</label>
              <textarea id="se-notes" rows={10} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Tonalidad, quién canta, indicaciones para músicos…" />
            </div>
            <div className="muted">{settings?.songs.showCredits ? 'El autor y el copyright aparecen en pequeño en la primera diapositiva.' : 'El autor y el copyright no se proyectan (se activa en Configuración → Canciones).'}</div>
          </div>
        )}
      </div>
    </Dialog>
  )
}
