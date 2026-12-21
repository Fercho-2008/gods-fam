import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { FileDown, ListPlus, Search, Star, Trash2, X } from 'lucide-react'
import { biblePresentation } from '@shared/slides'
import { completeBook, isBookPart, nextStep, typedLength } from '@shared/bibleRef'
import type { BibleBook, BibleHit, BibleInfo, BibleMark, BiblePassage, BibleRef, BibleVerse } from '@shared/types'
import { api, errMsg } from '../../api'
import { useApp } from '../../state/AppState'
import { projection } from '../../state/projection'
import { listen } from '../../utils/events'

/**
 * Biblia: traducciones importadas desde archivos .ewb del usuario (todo offline).
 * Estilo fijo de proyección (números de versículo y referencia abajo), igual para todas las traducciones.
 * Clic en un versículo lo prepara; Mayús+clic elige un rango; doble clic lo proyecta.
 */
export function BibleLibrary(): JSX.Element {
  const { run, notify, settings, updateSettings, service, setService, selectItem } = useApp()
  const [bibles, setBibles] = useState<BibleInfo[] | null>(null)
  const [books, setBooks] = useState<BibleBook[]>([])
  const [book, setBook] = useState(43)
  const [chapter, setChapter] = useState(1)
  const [verses, setVerses] = useState<BibleVerse[]>([])
  const [sel, setSel] = useState<{ from: number; to: number } | null>(null)
  const [anchor, setAnchor] = useState<number | null>(null)
  const [q, setQ] = useState('')
  const [hits, setHits] = useState<{ list: BibleHit[]; total: number } | null>(null)
  const [message, setMessage] = useState('')
  const [marksTab, setMarksTab] = useState<'recent' | 'favorite'>('recent')
  const [marks, setMarks] = useState<BibleMark[]>([])
  const [passage, setPassage] = useState<BiblePassage | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  const bibleId = bibles?.find((b) => b.id === settings?.bible.currentId)?.id ?? bibles?.[0]?.id ?? null
  const bible = bibles?.find((b) => b.id === bibleId) ?? null
  const bookInfo = books.find((b) => b.number === book)

  const loadBibles = useCallback(async () => setBibles((await run(() => api('bibles:list'))) ?? []), [run])
  useEffect(() => void loadBibles(), [loadBibles])
  useEffect(() => listen('focus-search', () => searchRef.current?.focus()), [])

  // Libros de la traducción elegida
  useEffect(() => {
    if (!bibleId) return setBooks([])
    void run(() => api('bibles:books', bibleId)).then((b) => {
      if (!b) return
      setBooks(b)
      if (!b.some((x) => x.number === book) && b[0]) {
        setBook(b[0].number)
        setChapter(1)
      }
    })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [bibleId, run])

  // Versículos del capítulo
  useEffect(() => {
    if (!bibleId || !books.some((b) => b.number === book)) return setVerses([])
    void run(() => api('bibles:chapter', bibleId, book, chapter)).then((v) => v && setVerses(v))
  }, [bibleId, books, book, chapter, run])

  const loadMarks = useCallback(async () => setMarks((await run(() => api('bibles:marks', marksTab))) ?? []), [marksTab, run])
  useEffect(() => void loadMarks(), [loadMarks])

  // Lo elegido se prepara en «Preparado»
  const ref: BibleRef | null = sel ? { book, chapter, from: sel.from, to: sel.to } : null
  const refKey = ref && bibleId ? `${bibleId}:${ref.book}:${ref.chapter}:${ref.from}-${ref.to}` : ''
  useEffect(() => {
    if (!ref || !bibleId) return setPassage(null)
    let alive = true
    api('bibles:passage', bibleId, ref)
      .then((p) => {
        if (!alive) return
        setPassage(p)
        selectItem(null)
        projection.setPreview(presentationOf(p))
      })
      .catch((e) => alive && notify(errMsg(e), 'error'))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refKey, settings?.projection])

  const presentationOf = (p: BiblePassage) =>
    biblePresentation(p, settings?.projection.bibleVersesPerSlide ?? 1, settings?.projection.bibleFont ?? 'Tahoma')

  const goTo = (b: number, c: number, from?: number, to?: number): void => {
    setBook(b)
    setChapter(c)
    setAnchor(from ?? null)
    setSel(from ? { from, to: to ?? from } : null)
    setHits(null)
  }

  // Posición del cursor/selección a aplicar tras actualizar el cuadro de cita (autocompletado).
  const pendingSel = useRef<[number, number] | null>(null)
  useLayoutEffect(() => {
    const el = searchRef.current
    const s = pendingSel.current
    if (!el || !s) return
    pendingSel.current = null
    el.setSelectionRange(s[0], s[1])
  }, [q])

  /** Intro: una cita (Juan 3:16) sale directamente en la pantalla; si son palabras, se buscan. */
  const goRef = async (): Promise<void> => {
    if (!bibleId || !q.trim()) return
    const text = q.replace(/[:\s]+$/, '')
    const r = await run(() => api('bibles:search', bibleId, text))
    if (!r) return
    setMessage('')
    if (r.kind === 'passage') {
      goTo(r.passage.book, r.passage.chapter, r.passage.from, r.passage.to)
      showNow(r.passage)
    } else if (r.kind === 'words') setHits({ list: r.hits, total: r.total })
    else {
      setHits(null)
      setMessage(r.message)
    }
  }

  const clickVerse = (v: BibleVerse, shift: boolean): void => {
    if (shift && anchor != null) {
      const a = Math.min(anchor, v.verse)
      const b = Math.max(anchor, v.verse)
      const end = verses.filter((x) => x.verse <= b).reduce((m, x) => Math.max(m, x.verseTo), b)
      setSel({ from: a, to: end })
    } else {
      setAnchor(v.verse)
      setSel({ from: v.verse, to: v.verseTo })
    }
  }

  const remember = (kind: 'recent' | 'favorite', p: BiblePassage): void => {
    void api('bibles:addMark', kind, { book: p.book, chapter: p.chapter, from: p.from, to: p.to }, p.reference).then(() => {
      if (kind === marksTab) void loadMarks()
    }).catch(() => {})
  }

  const addToService = (): void => {
    if (!passage || !service || !bibleId) return
    void run(async () => {
      const title = `${passage.reference} (${passage.bibleAbbrev})`
      setService(await api('services:addItem', service.id, {
        kind: 'bible', title,
        data: { bibleId, book: passage.book, chapter: passage.chapter, from: passage.from, to: passage.to }
      }))
      remember('recent', passage)
      notify(`Añadido al servicio: ${title}`)
    })
  }

  const showNow = (p = passage): void => {
    if (!p) return
    projection.showNow(presentationOf(p))
    remember('recent', p)
  }

  const importBibles = (): void =>
    void run(async () => {
      const r = await api('bibles:import')
      if (!r) return
      await loadBibles()
      if (r.imported.length) notify(`Importadas: ${r.imported.map((b) => b.abbrev).join(', ')}`)
      if (r.errors.length) notify(`No se pudieron importar: ${r.errors.map((e) => `${e.file} (${e.error})`).join('; ')}`, 'error')
      if (!settings?.bible.currentId && r.imported[0]) await updateSettings({ bible: { currentId: r.imported[0].id } })
    })

  const removeBible = (): void => {
    if (!bible || !confirm(`¿Quitar la traducción ${bible.abbrev} de GOD'S FAM? Podrás volver a importarla desde su archivo .ewb.`)) return
    void run(async () => {
      await api('bibles:remove', bible.id)
      await updateSettings({ bible: { currentId: null } })
      await loadBibles()
    }, 'Traducción quitada')
  }

  const isFav = useMemo(
    () => !!passage && marks.some((m) => marksTab === 'favorite' && m.book === passage.book && m.chapter === passage.chapter && m.from === passage.from && m.to === passage.to),
    [passage, marks, marksTab]
  )

  if (bibles === null) return <div className="empty">Cargando…</div>

  if (bibles.length === 0)
    return (
      <div className="empty">
        <h4>Todavía no hay ninguna Biblia</h4>
        Importa tus Biblias en formato GOD'S FAM (.gfb). Se guardan dentro del programa y funcionan sin Internet.
        <button className="primary" onClick={importBibles} style={{ marginTop: 6 }}>
          <FileDown size={15} /> Importar Biblias…
        </button>
      </div>
    )

  return (
    <>
      <div className="lib-tools">
        <select
          value={bibleId ?? ''}
          onChange={(e) => void updateSettings({ bible: { currentId: e.target.value } })}
          aria-label="Traducción"
          title="Traducción"
          className="bible-pick"
        >
          {bibles.map((b) => <option key={b.id} value={b.id}>{b.abbrev} — {b.name}</option>)}
        </select>
        <button onClick={importBibles} title="Importar más traducciones (.ewb)"><FileDown size={14} /> Importar…</button>
        <button className="icon danger" onClick={removeBible} title="Quitar esta traducción"><Trash2 size={14} /></button>
        <span className="tool-sep" />
        <div className="search">
          <Search size={14} />
          <input
            ref={searchRef}
            className="bible-ref"
            value={q}
            onChange={(e) => {
              const el = e.target
              const v = el.value
              const inserting = (e.nativeEvent as InputEvent).inputType?.startsWith('insert')
              // Autocompletar el libro: se escribe el nombre entero y queda seleccionado lo que falta.
              if (inserting && el.selectionStart === v.length && isBookPart(v)) {
                const b = completeBook(v, books)
                if (b && b.name.length > typedLength(v, b.name)) {
                  pendingSel.current = [typedLength(v, b.name), b.name.length]
                  setQ(b.name)
                  return
                }
              }
              setQ(v)
            }}
            onKeyDown={(e) => {
              const el = e.currentTarget
              if (e.key === 'Enter') {
                e.preventDefault()
                void goRef()
                return
              }
              // Espacio o →: libro → capítulo → versículo (solo con el cursor al final)
              if ((e.key === ' ' || e.key === 'ArrowRight') && el.selectionEnd === el.value.length) {
                const step = nextStep(el.value, books)
                if (!step) return
                e.preventDefault()
                pendingSel.current = [step.text.length, step.text.length]
                setQ(step.text)
                if (step.kind === 'book') goTo(step.book, 1)
                else {
                  const c = Number(/(\d+):$/.exec(step.text)?.[1])
                  if (c && bookInfo && c <= bookInfo.chapters) goTo(book, c)
                }
              }
            }}
            placeholder="Libro capítulo:versículo (p. ej. Juan 3:16) o palabras · Intro proyecta"
            aria-label="Buscar en la Biblia"
          />
          {(q || hits) && <button className="ghost icon" onClick={() => { setQ(''); setHits(null); setMessage('') }} aria-label="Borrar búsqueda"><X size={13} /></button>}
        </div>
        <span className="spacer" />
        <button className="icon" disabled={!passage} onClick={() => passage && remember('favorite', passage)} title="Guardar en favoritos">
          <Star size={15} className={'star' + (isFav ? ' on' : '')} fill={isFav ? 'currentColor' : 'none'} />
        </button>
        <button disabled={!passage} onClick={addToService} title="Añade el pasaje elegido al servicio"><ListPlus size={15} /> Añadir al servicio</button>
        <button className="go-live" disabled={!passage} onClick={() => showNow()} title="Proyecta el pasaje elegido ahora mismo">Proyectar ahora</button>
      </div>

      <div className="bible">
        <div className="bcol books" role="listbox" aria-label="Libros">
          {books.map((b) => (
            <div key={b.number} role="option" aria-selected={b.number === book} className={'bi' + (b.number === book ? ' sel' : '') + (b.number === 40 ? ' nt' : '')} onClick={() => goTo(b.number, 1)}>
              {b.name}
            </div>
          ))}
        </div>
        <div className="bcol chapters" aria-label="Capítulos">
          {Array.from({ length: bookInfo?.chapters ?? 0 }, (_, i) => i + 1).map((c) => (
            <button key={c} className={'ch' + (c === chapter ? ' sel' : '')} onClick={() => goTo(book, c)}>{c}</button>
          ))}
        </div>
        <div className="bcol verses">
          <div className="bhead">
            {hits ? `${hits.total} resultados${hits.total > hits.list.length ? ` (se muestran ${hits.list.length})` : ''}` : `${bookInfo?.name ?? ''} ${chapter}`}
            {passage && !hits && <span className="muted"> · elegido: {passage.reference}</span>}
          </div>
          {message && <div className="empty">{message}</div>}
          {hits ? (
            hits.list.map((h, i) => (
              <div key={i} className="vr hit" onClick={() => goTo(h.book, h.chapter, h.verse, h.verseTo)} onDoubleClick={() => goTo(h.book, h.chapter, h.verse, h.verseTo)}>
                <b>{h.reference}</b> {h.text}
              </div>
            ))
          ) : (
            verses.map((v) => {
              const on = !!sel && v.verse >= sel.from && v.verseTo <= sel.to
              return (
                <div
                  key={v.verse}
                  className={'vr' + (on ? ' sel' : '')}
                  onClick={(e) => clickVerse(v, e.shiftKey)}
                  onDoubleClick={() =>
                    bibleId && void run(() => api('bibles:passage', bibleId, { book, chapter, from: v.verse, to: v.verseTo })).then((p) => p && showNow(p))
                  }
                  title="Clic: preparar · Mayús+clic: elegir varios · Doble clic: proyectar"
                >
                  <sup>{v.verseTo !== v.verse ? `${v.verse}-${v.verseTo}` : v.verse}</sup> {v.text || <span className="muted">(agrupado con el anterior)</span>}
                </div>
              )
            })
          )}
        </div>
        <div className="bcol marks">
          <div className="seg marks-tabs" role="group">
            <button className={marksTab === 'recent' ? 'on' : ''} onClick={() => setMarksTab('recent')}>Recientes</button>
            <button className={marksTab === 'favorite' ? 'on' : ''} onClick={() => setMarksTab('favorite')}>Favoritos</button>
          </div>
          {marks.length === 0 && <div className="muted" style={{ padding: 8, fontSize: 12 }}>{marksTab === 'recent' ? 'Aquí aparecerán los pasajes que uses.' : 'Pulsa la estrella para guardar un pasaje.'}</div>}
          {marks.map((m) => (
            <div key={m.id} className="bi mark" onClick={() => goTo(m.book, m.chapter, m.from, m.to)}>
              <span>{m.label}</span>
              <button className="ghost icon" title="Quitar" onClick={(e) => { e.stopPropagation(); void api('bibles:removeMark', m.id).then(loadMarks) }}><X size={12} /></button>
            </div>
          ))}
        </div>
      </div>
      <div className="bible-foot">{bible?.copyright || `${bible?.name ?? ''}`}</div>
    </>
  )
}
