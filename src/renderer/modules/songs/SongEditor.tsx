import { Group, Panel, Separator, useDefaultLayout } from 'react-resizable-panels'
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { Scissors, SplitSquareVertical } from 'lucide-react'
import { nextSectionLabel, remapSlideBackgrounds, songPresentation, splitEvery, lookOf } from '@shared/slides'
import type { Song, SongBackgrounds } from '@shared/types'
import { resolverFor, useMedia } from '../../state/media'
import { useProjection } from '../../state/projection'
import { BackgroundSelect } from '../media/BackgroundSelect'
import { CAPS_SEPARATOR, buildCapsDict, capsAfterTyping, capsAll } from '@shared/autocaps'
import { api } from '../../api'
import { Dialog } from '../../components/Dialog'
import { SlideView } from '../../components/SlideView'
import { useApp } from '../../state/AppState'

const SECTIONS = ['Verso', 'Coro', 'Pre-coro', 'Puente', 'Intro', 'Final'] as const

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
export function SongEditor(props: { song: Song | null; onClose: () => void; onSaved: (s: Song) => void }): JSX.Element {
  const { run, settings } = useApp()
  const s = props.song
  const [tab, setTab] = useState<'lyrics' | 'data'>('lyrics')
  const [title, setTitle] = useState(s?.title ?? '')
  const [author, setAuthor] = useState(s?.author ?? '')
  const [copyright, setCopyright] = useState(s?.copyright ?? '')
  const [ccli, setCcli] = useState(s?.ccli ?? '')
  const [tags, setTags] = useState((s?.tags ?? []).join(', '))
  const [lyrics, setLyrics] = useState(s?.lyrics ?? '')
  const [notes, setNotes] = useState(s?.notes ?? '')
  const [every, setEvery] = useState(2)
  const [cur, setCur] = useState(0)
  const [busy, setBusy] = useState(false)
  const ta = useRef<HTMLTextAreaElement>(null)

  // Fondos propios: de toda la canción y de diapositivas concretas.
  const origBgs = s?.backgrounds ?? { song: null, slides: {} }
  const [bgs, setBgs] = useState<SongBackgrounds>(origBgs)
  const { items: media } = useMedia()
  const { backgrounds: defaults } = useProjection()
  const resolve = useMemo(() => resolverFor(new Map(media.map((m) => [m.id, m]))), [media])

  // texto y vista previa: el reparto se cambia arrastrando la junta y se recuerda
  const split = useDefaultLayout({ id: 'gf-song-editor', storage: localStorage })
  const pres = useMemo(
    () => songPresentation({ id: s?.id ?? 'nueva', title: title || 'Sin título', lyrics, author, copyright, backgrounds: bgs }, settings?.projection.songFont ?? 'Tahoma', resolve, lookOf(settings?.projection)),
    [s?.id, title, lyrics, author, copyright, bgs, resolve, settings?.projection.songFont, settings?.projection.bibleStyle, settings?.projection.textMax, settings?.projection.refScale]
  )
  const total = pres.slides.length
  const shown = Math.min(cur, Math.max(0, total - 1))

  // Si al editar la letra una diapositiva cambia de número, su fondo la acompaña.
  const prevTexts = useRef(pres.slides.map((x) => x.text))
  useEffect(() => {
    const texts = pres.slides.map((x) => x.text)
    const old = prevTexts.current
    prevTexts.current = texts
    if (texts.length === old.length && texts.every((t, i) => t === old[i])) return
    if (Object.keys(bgs.slides).length) setBgs((b) => ({ ...b, slides: remapSlideBackgrounds(b.slides, old, texts) }))
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pres])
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
  const apply = (text: string, caret: number): void => {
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

  const newSlide = (): void => {
    const el = ta.current
    const pos = el ? el.selectionStart : lyrics.length
    const before = lyrics.slice(0, pos).replace(/[ \t]+$/, '').replace(/\n+$/, '')
    const after = lyrics.slice(pos).replace(/^\s+/, '')
    apply(before + '\n\n' + after, before.length + 2)
  }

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
      backgrounds: { song: bgs.song, slides: Object.fromEntries(Object.entries(bgs.slides).filter(([k]) => Number(k) < total)) }
    }
    const saved = await run(() => (s ? api('songs:update', s.id, input) : api('songs:create', input)), s ? 'Canción guardada' : 'Canción creada')
    setBusy(false)
    if (saved) props.onSaved(saved)
  }

  const dirty =
    title !== (s?.title ?? '') || lyrics !== (s?.lyrics ?? '') || notes !== (s?.notes ?? '') || author !== (s?.author ?? '') ||
    copyright !== (s?.copyright ?? '') || ccli !== (s?.ccli ?? '') || tags !== (s?.tags ?? []).join(', ') ||
    JSON.stringify(bgs) !== JSON.stringify(origBgs)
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
            {total === 1 ? '1 diapositiva' : `${total} diapositivas`} · Ctrl+S guarda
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
              <textarea
                ref={ta}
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
                  setLyrics(v)
                  setCur(slideAtCaret(v, el.selectionStart, songPresentation({ id: 'x', title: '', lyrics: v }, 'Tahoma').slides.length))
                }}
                onClick={syncCaret}
                onKeyUp={syncCaret}
                spellCheck={false}
                placeholder={'Escribe o pega la letra.\n\nUna línea en blanco crea una diapositiva nueva.\nUsa los botones de arriba para marcar Verso, Coro, Puente…'}
                autoFocus={!!s}
              />
              <div className="se-help muted">Línea en blanco = diapositiva nueva · Las etiquetas como [Coro] no se proyectan.</div>
            </Panel>
            <Separator />
            <Panel id="preview" defaultSize="55" minSize="30" className="se-right">
              <div className="se-preview">
                {total > 0 ? <SlideView presentation={pres} index={shown} backgrounds={defaults} /> : <div className="se-empty">La vista previa aparecerá al escribir la letra</div>}
              </div>
              <div className="se-caption">
                {total > 0 ? <>Diapositiva {shown + 1} de {total}{pres.slides[shown]?.label ? ` · ${pres.slides[shown].label}` : ''}</> : 'Sin diapositivas'}
              </div>
              <div className="se-bgs">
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
                    <SlideView presentation={pres} index={i} backgrounds={defaults} />
                    <span className="cap"><b>{i + 1}</b>{sl.label && <span>{sl.label}</span>}{bgs.slides[String(i)] && <span className="own-bg" title="Tiene fondo propio">fondo propio</span>}</span>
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
            <div className="muted">El autor y el copyright aparecen en pequeño en la primera diapositiva.</div>
          </div>
        )}
      </div>
    </Dialog>
  )
}
