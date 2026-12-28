import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { BookOpen, ChevronLeft, ChevronRight, FileDown, ListPlus, Search, Settings, Sparkles, Star, X } from 'lucide-react'
// se carga la primera vez que se abre (menos memoria al arrancar)
const InsightPanel = lazy(() => import('./InsightPanel').then((m) => ({ default: m.InsightPanel })))
import { serviceDrag } from '../../utils/serviceDrag'
import { armPrepared, projectIfArmed } from '../../utils/prepareThenProject'
import { Group, Panel, Separator, useDefaultLayout } from 'react-resizable-panels'
import { ContextMenu, type MenuItem } from '../media/MediaTile'
import { biblePresentation, lookOf } from '@shared/slides'
import { completeBook, completeRef, isBookPart, nextStep, refInputOk, typedLength, refFields, fieldAt, refKey as refKeyDown, type LastRef, type RefLimits } from '@shared/bibleRef'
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
// Último capítulo y versículo proyectado de cada libro (para completar «juan» → donde se quedó).
const LAST_KEY = 'gf.bible.lastRefs'
function lastRefs(): Record<number, LastRef> {
  try {
    return JSON.parse(localStorage.getItem(LAST_KEY) ?? '{}') as Record<number, LastRef>
  } catch {
    return {}
  }
}
function saveLastRef(book: number, r: LastRef): void {
  localStorage.setItem(LAST_KEY, JSON.stringify({ ...lastRefs(), [book]: r }))
}

/** Dónde estaba la Biblia al irse a otra pestaña (Canciones, Medios…): al volver sigue en el mismo versículo. */
let kept: {
  book: number; chapter: number; sel: { from: number; to: number } | null; anchor: number | null
  words: boolean; q: string; hits: { list: BibleHit[]; total: number } | null
} | null = null

export function BibleLibrary(): JSX.Element {
  const { run, notify, settings, updateSettings, service, setService, selectItem } = useApp()
  const [bibles, setBibles] = useState<BibleInfo[] | null>(null)
  const [books, setBooks] = useState<BibleBook[]>([])
  // La primera vez: Génesis 1:1 marcado (sin tocar lo que haya en Preparado); después, donde se quedó.
  const [book, setBook] = useState(kept?.book ?? 1)
  const [chapter, setChapter] = useState(kept?.chapter ?? 1)
  const [verses, setVerses] = useState<BibleVerse[]>([])
  const [sel, setSel] = useState<{ from: number; to: number } | null>(kept ? kept.sel : { from: 1, to: 1 })
  const firstPick = useRef(true)
  /** Sube con cada clic: volver a pulsar el versículo que ya estaba elegido lo prepara otra vez (p. ej. tras una cámara). */
  const [pick, setPick] = useState(0)
  /** Versículos añadidos con Espacio: van todos juntos en una diapositiva, con su número delante. */
  const [joined, setJoined] = useState(false)
  const [dragId, setDragId] = useState<string | null>(null)
  const [anchor, setAnchor] = useState<number | null>(kept ? kept.anchor : 1)
  const [q, setQ] = useState(kept?.words ? kept.q : '')
  /** Lupa: buscar palabras dentro de los versículos en vez de citas. */
  const [words, setWords] = useState(kept?.words ?? false)
  const nopeAt = useRef(0)
  const wordsRef = useRef(false)
  wordsRef.current = words
  const [hits, setHits] = useState<{ list: BibleHit[]; total: number } | null>(kept?.hits ?? null)
  useEffect(() => {
    kept = { book, chapter, sel, anchor, words, q: words ? q : '', hits }
  }, [book, chapter, sel, anchor, words, q, hits])
  const [message, setMessage] = useState('')
  const [marksTab, setMarksTab] = useState<'recent' | 'favorite'>('recent')
  const [marks, setMarks] = useState<BibleMark[]>([])
  const [passage, setPassage] = useState<BiblePassage | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const [insight, setInsight] = useState(false)
  const closeInsight = useCallback(() => setInsight(false), [])

  // Pestañas de traducciones en el orden elegido por el usuario (las nuevas, al final).
  const order = settings?.bible.order ?? []
  const tabs = bibles ? [...bibles].sort((a, b) => rank(a.id) - rank(b.id)) : []
  function rank(id: string): number {
    const i = order.indexOf(id)
    return i < 0 ? 1000 : i
  }
  const dropTab = (target: string): void => {
    if (!dragId || dragId === target) return
    const ids = tabs.map((t) => t.id).filter((x) => x !== dragId)
    ids.splice(ids.indexOf(target), 0, dragId)
    setDragId(null)
    void updateSettings({ bible: { order: ids } })
  }
  const bibleId = bibles?.find((b) => b.id === settings?.bible.currentId)?.id ?? bibles?.[0]?.id ?? null
  const bible = bibles?.find((b) => b.id === bibleId) ?? null
  const bookInfo = books.find((b) => b.number === book)

  const loadBibles = useCallback(async () => setBibles((await run(() => api('bibles:list'))) ?? []), [run])
  useEffect(() => void loadBibles(), [loadBibles])
  useEffect(() => listen('focus-search', () => searchRef.current?.focus()), [])
  const typeKeyRef = useRef<(key: string) => boolean>(() => false)

  // Con la pestaña Biblia abierta, cualquier letra o número que se teclee (sin estar escribiendo en otro campo) empieza
  // una cita nueva en el cuadro: más rápido durante el culto. Flechas, Espacio, Intro y Ctrl+… siguen con sus funciones.
  // Solo llega cuando GOD'S FAM es la ventana activa (si se ha hecho clic en otro programa, Windows no le pasa las teclas).
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      const el = searchRef.current
      if (!el || e.ctrlKey || e.metaKey || e.altKey || e.key.length !== 1 || e.key === ' ') return
      if (!/[\p{L}\p{N}]/u.test(e.key)) return
      const t = e.target as HTMLElement | null
      if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return
      if (document.querySelector('[data-modal-open], .ctxmenu, .bgpop')) return
      // la tecla no hace su atajo (B, W, L, C…): se escribe en el cuadro como el comienzo de una cita
      e.stopPropagation()
      el.dataset.fresh = '0'
      // como EasyWorship: el cuadro sigue con sus tres casillas y la tecla va a la del libro («j» → «Juan 1:1»)
      if (typeKeyRef.current(e.key)) {
        e.preventDefault()
        return
      }
      el.value = ''
      setQ('')
      el.focus()
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [])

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

  // El libro entero seguido («2:24, 2:25, 3:1…»): se baja de un capítulo al siguiente sin cambiar nada
  useEffect(() => {
    if (!bibleId || !books.some((b) => b.number === book)) return setVerses([])
    void run(() => api('bibles:book', bibleId, book)).then((v) => v && setVerses(v))
  }, [bibleId, books, book, run])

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
        if (firstPick.current) {
          firstPick.current = false
          return
        }
        selectItem(null)
        projection.setPreview(presentationOf(p))
      })
      .catch((e) => alive && notify(errMsg(e), 'error'))
    return () => {
      alive = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refKey, settings?.projection, pick, joined])

  const presentationOf = (p: BiblePassage) =>
    biblePresentation(p, joined ? 999 : settings?.projection.bibleVersesPerSlide ?? 1, settings?.projection.bibleFont ?? 'Tahoma', lookOf(settings?.projection), settings?.projection.bibleNumbers !== false)

  const goTo = (b: number, c: number, from?: number, to?: number, keepJoined = false): void => {
    if (!keepJoined) setJoined(false)
    setBook(b)
    setChapter(c)
    setAnchor(from ?? null)
    setSel(from ? { from, to: to ?? from } : null)
    setHits(null)
    if (from) setPick((n) => n + 1)
  }

  /** Un resultado de la búsqueda de palabras: se prepara (se ve en Preparado) sin cerrar la lista de resultados. */
  const pickHit = (h: BibleHit): void => {
    setJoined(false)
    setBook(h.book)
    setChapter(h.chapter)
    setAnchor(h.verse)
    setSel({ from: h.verse, to: h.verseTo })
    setPick((n) => n + 1)
  }
  const showHit = (h: BibleHit): void => {
    if (!bibleId) return
    void run(() => api('bibles:passage', bibleId, { book: h.book, chapter: h.chapter, from: h.verse, to: h.verseTo })).then((p) => p && showNow(p))
  }

  // Mientras se escribe la cita, la lista va al versículo y se ve en Preparado (sin pulsar Intro; Intro proyecta).
  // En la lupa, se buscan las palabras al dejar de escribir.
  const typeSeq = useRef(0)
  useEffect(() => {
    if (!bibleId || document.activeElement !== searchRef.current) return
    const text = q.trim()
    if (words) {
      if (text.length < 3) return
      const n = ++typeSeq.current
      const t = setTimeout(() => {
        void api('bibles:search', bibleId, text, 'words').then((r) => {
          if (n !== typeSeq.current) return
          setMessage(r.kind === 'none' ? r.message : '')
          setHits(r.kind === 'words' ? { list: r.hits, total: r.total } : null)
        }).catch(() => {})
      }, 350)
      return () => clearTimeout(t)
    }
    if (!text || text === refText) return
    const full = completeRef(text, books, (b) => lastRefs()[b])
    if (!full) return
    const n = ++typeSeq.current
    const t = setTimeout(() => {
      void api('bibles:search', bibleId, full, 'ref').then((r) => {
        if (n !== typeSeq.current || r.kind !== 'passage') return
        setMessage('')
        goTo(r.passage.book, r.passage.chapter, r.passage.from, r.passage.to)
      }).catch(() => {})
    }, 180)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [q, words, bibleId, books])

  // La lista baja (o sube) sola hasta el versículo elegido si no está a la vista
  useEffect(() => {
    const id = requestAnimationFrame(() => {
      const box = document.querySelector<HTMLElement>('.bcol.verses')
      const el = box?.querySelector<HTMLElement>('.vr.sel')
      // sin versículo elegido (se ha pulsado un capítulo): el principio de ese capítulo arriba del todo
      if (box && !el && !hits) return box.querySelector<HTMLElement>(`.vr[data-ch="${chapter}"]`)?.scrollIntoView({ block: 'start' })
      if (!box || !el) return
      const b = box.getBoundingClientRect()
      const r = el.getBoundingClientRect()
      if (r.top < b.top + 24 || r.bottom > b.bottom) el.scrollIntoView({ block: 'center' })
    })
    return () => cancelAnimationFrame(id)
  }, [sel?.from, chapter, book, verses, hits])

  /** Intro: una cita (Juan 3:16) sale directamente en la pantalla; si son palabras, se buscan. */
  const goRef = async (): Promise<void> => {
    if (!bibleId || !q.trim()) return
    // modo palabras (lupa): se busca el texto tal cual, nunca se interpreta como cita
    if (words) {
      const r = await run(() => api('bibles:search', bibleId, q.trim(), 'words'))
      if (!r) return
      setMessage(r.kind === 'none' ? r.message : '')
      setHits(r.kind === 'words' ? { list: r.hits, total: r.total } : null)
      return
    }
    // «juan» → «Juan 1:1» (o donde se quedó la última vez), «juan 3» → «Juan 3:1»; lo escrito se respeta.
    const full = completeRef(q, books, (b) => lastRefs()[b])
    if (full && full !== q) setQ(full)
    const text = full ?? q.trim()
    // modo cita: si no es una cita no se busca nada (así no hay accidentes en pleno culto)
    const r = await run(() => api('bibles:search', bibleId, text, 'ref'))
    if (!r) return
    setMessage('')
    if (r.kind === 'passage') {
      // Intro tras juntar versículos con Espacio: se proyectan juntos, en una diapositiva
      const keep = joined && !!sel && r.passage.book === book && r.passage.chapter === chapter && r.passage.from === sel.from && r.passage.to === sel.to
      goTo(r.passage.book, r.passage.chapter, r.passage.from, r.passage.to, keep)
      showNow(r.passage)
      // queda la cita completa con el libro seleccionado: se puede escribir la siguiente directamente
      const shown = r.passage.reference
      setQ(shown)
      requestAnimationFrame(() => {
        const el = searchRef.current
        const cut = shown.lastIndexOf(' ')
        if (el && cut > 0) el.setSelectionRange(0, cut)
      })
    } else if (r.kind === 'words') setHits({ list: r.hits, total: r.total })
    else {
      setHits(null)
      setMessage(r.message)
    }
  }

  /**
   * Espacio en la casilla del versículo: añade el versículo siguiente a la MISMA diapositiva («Juan 4:5» → «Juan 4:5-6»),
   * cada uno con su número delante. Otra vez Espacio, otro más.
   */
  const joinNext = (el: HTMLInputElement): void => {
    if (!sel || !bookInfo || el.value !== refText) return
    const next = verses.find((v) => v.chapter === chapter && v.verse > sel.to)
    if (!next) return
    const s2 = { from: sel.from, to: next.verseTo }
    const text = `${bookInfo.name} ${chapter}:${s2.from}-${s2.to}`
    el.value = text
    el.setSelectionRange(text.length, text.length)
    setQ(text)
    setJoined(true)
    setSel(s2)
    setPick((n) => n + 1)
  }

  const clickVerse = (v: BibleVerse, shift: boolean): void => {
    setJoined(false)
    // un pasaje es de un solo capítulo: Mayús+clic en otro capítulo empieza una selección nueva
    if (shift && anchor != null && v.chapter === chapter) {
      const a = Math.min(anchor, v.verse)
      const b = Math.max(anchor, v.verse)
      const end = verses.filter((x) => x.chapter === chapter && x.verse <= b).reduce((m, x) => Math.max(m, x.verseTo), b)
      setSel({ from: a, to: end })
    } else {
      setChapter(v.chapter)
      setAnchor(v.verse)
      setSel({ from: v.verse, to: v.verseTo })
    }
    setPick((n) => n + 1)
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
    saveLastRef(p.book, { chapter: p.chapter, verse: p.from })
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

  // Traducciones: no se borran, solo se ocultan (clic derecho en la pestaña o desde el engranaje).
  const hidden = settings?.bible.hidden ?? []
  const setHidden = (id: string, hide: boolean): void => {
    const next = hide ? [...new Set([...hidden, id])] : hidden.filter((x) => x !== id)
    const visible = tabs.filter((t) => !next.includes(t.id))
    if (!visible.length) return notify('Tiene que quedar al menos una traducción a la vista', 'error')
    void updateSettings({ bible: { hidden: next, ...(hide && id === bibleId ? { currentId: visible[0].id } : {}) } })
  }
  const hiddenItems = (): MenuItem[] =>
    tabs.filter((t) => hidden.includes(t.id)).map((t) => ({ label: `Mostrar ${t.abbrev} (${t.name})`, onClick: () => setHidden(t.id, false) }))
  const [menu, setMenu] = useState<{ x: number; y: number; items: MenuItem[] } | null>(null)
  const openGear = (e: React.MouseEvent): void => {
    const r = (e.currentTarget as HTMLElement).getBoundingClientRect()
    setMenu({
      x: r.left,
      y: r.bottom + 2,
      items: [
        { label: 'Importar traducciones…', onClick: importBibles },
        { label: `${showBooks ? '✓ ' : '    '}Mostrar la lista de libros`, onClick: () => void updateSettings({ bible: { showBooks: !showBooks } }) },
        { label: `${showChapters ? '✓ ' : '    '}Mostrar los capítulos`, onClick: () => void updateSettings({ bible: { showChapters: !showChapters } }) },
        ...hiddenItems()
      ]
    })
  }
  const showBooks = settings?.bible.showBooks ?? false
  const showChapters = settings?.bible.showChapters ?? false
  const visibleTabs = tabs.filter((t) => !hidden.includes(t.id))

  // El cuadro muestra la cita actual («Génesis 1:1»); al entrar en él queda seleccionado el libro y lo que se escriba la sustituye.
  const refText = bookInfo && sel ? `${bookInfo.name} ${chapter}:${sel.from}${sel.to !== sel.from ? '-' + sel.to : ''}` : ''
  useEffect(() => {
    // también con el foco puesto si el cuadro está vacío (al arrancar): así siempre salen libro, capítulo y versículo
    if ((document.activeElement !== searchRef.current || !searchRef.current?.value.trim()) && !hits && !wordsRef.current) setQ(refText)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [refText])
  // capítulos del libro y versículos de cada capítulo (de la Biblia abierta): el cuadro no deja escribir citas que no existen
  const refLimits = (value: string): RefLimits | undefined => {
    const f = refFields(value)
    if (!f || !bookInfo || value.slice(0, f.book[1]) !== bookInfo.name) return undefined
    return {
      chapters: bookInfo.chapters,
      verses: (c) => {
        let m = 0
        for (const v of verses) if (v.chapter === c && v.verseTo > m) m = v.verseTo
        return m || undefined
      }
    }
  }
  // tecla escrita fuera del cuadro (con la pestaña Biblia abierta): la cita actual entera y la tecla en la casilla del libro
  typeKeyRef.current = (key: string): boolean => {
    const el = searchRef.current
    if (!el || words || hits || !refText || !bookInfo) return false
    el.value = refText
    el.focus()
    const r = refKeyDown(refText, 0, bookInfo.name.length, key, books, refLimits(refText))
    if (!r || typeof r === 'string') {
      setQ(refText)
      el.setSelectionRange(0, bookInfo.name.length)
      return true
    }
    el.value = r.value
    el.setSelectionRange(r.selStart, r.selEnd)
    setQ(r.value)
    return true
  }
  const selectBook = (): void => {
    const el = searchRef.current
    if (el && bookInfo && el.value === refText && el.value.startsWith(bookInfo.name)) el.setSelectionRange(0, bookInfo.name.length)
  }
  const chapterStep = (d: number): void => {
    const c = chapter + d
    if (bookInfo && c >= 1 && c <= bookInfo.chapters) return goTo(book, c, 1)
    const i = books.findIndex((b) => b.number === book) + d
    const nb = books[i]
    if (nb) goTo(nb.number, d > 0 ? 1 : nb.chapters, 1)
  }
  const layout = useDefaultLayout({ id: `gf-bible-${showBooks ? 1 : 0}${showChapters ? 1 : 0}`, storage: localStorage })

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
        <div className="bible-tabs" role="tablist" aria-label="Traducción">
          {visibleTabs.map((b) => (
            <button
              key={b.id}
              draggable
              onDragStart={(e) => {
                setDragId(b.id)
                e.dataTransfer.effectAllowed = 'move'
              }}
              onDragOver={(e) => dragId && e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault()
                dropTab(b.id)
              }}
              onDragEnd={() => setDragId(null)}
              role="tab"
              aria-selected={b.id === bibleId}
              className={'btab' + (b.id === bibleId ? ' on' : '')}
              onClick={() => void updateSettings({ bible: { currentId: b.id } })}
              onContextMenu={(e) => {
                e.preventDefault()
                setMenu({ x: e.clientX, y: e.clientY, items: [{ label: `Ocultar ${b.abbrev}`, onClick: () => setHidden(b.id, true) }, ...hiddenItems()] })
              }}
              title={`${b.name}\nArrástrala para cambiar el orden · Clic derecho: ocultar`}
            >
              {b.abbrev}
            </button>
          ))}
        </div>
        <button className="icon bible-gear" onClick={openGear} title="Opciones: importar traducciones, mostrar libros y capítulos, traducciones ocultas" aria-label="Opciones de la Biblia"><Settings size={15} /></button>
        <span className="tool-sep" />
        <div className="search">
          <input
            ref={searchRef}
            className="bible-ref"
            value={q}
            onChange={(e) => {
              const el = e.target
              const v = el.value
              const inserting = (e.nativeEvent as InputEvent).inputType?.startsWith('insert')
              // Corrector: en el nombre del libro no se deja escribir una letra que no lleve a ningún libro («jhuan», «juana»)
              // (solo al teclear letra a letra: lo pegado se corrige o se rechaza al pulsar Intro)
              const typed = (e.nativeEvent as InputEvent).inputType === 'insertText' && ((e.nativeEvent as InputEvent).data?.length ?? 0) === 1
              // se mira lo escrito hasta el cursor: si se escribe encima del libro de «Génesis 1:1», el «1:1» de detrás no cuenta
              if (!words && typed && !refInputOk(v.slice(0, el.selectionStart ?? v.length), books)) {
                el.classList.remove('nope')
                void el.offsetWidth
                el.classList.add('nope')
                if (Date.now() - nopeAt.current > 4000) {
                  nopeAt.current = Date.now()
                  notify(`No hay ningún libro que se escriba «${v.trim()}». Para buscar palabras, pulse la lupa de la derecha.`)
                }
                return
              }
              // Autocompletar el libro: se escribe el nombre entero y queda seleccionado lo que falta.
              if (!words && inserting && el.selectionStart === v.length && isBookPart(v)) {
                const b = completeBook(v, books)
                if (b && b.name.length > typedLength(v, b.name)) {
                  // se aplica ya mismo: si la propuesta no cambia («Génesis» otra vez) React no volvería a pintar
                  el.value = b.name
                  el.setSelectionRange(typedLength(v, b.name), b.name.length)
                  setQ(b.name)
                  return
                }
              }
              setQ(v)
            }}
            // entrar con el teclado deja el libro seleccionado; con el ratón manda el clic (casilla que hay debajo)
            onMouseDown={(e) => { e.currentTarget.dataset.mouse = '1' }}
            onFocus={(e) => {
              const el = e.currentTarget
              if (el.dataset.mouse !== '1') requestAnimationFrame(selectBook)
            }}
            onMouseUp={(e) => {
              // como EasyWorship: el clic selecciona la casilla (libro, capítulo o versículo) que hay debajo
              const el = e.currentTarget
              el.dataset.mouse = '0'
              if (words) return
              // con un ratón de verdad Chromium coloca el cursor DESPUÉS de este evento y borraba la selección:
              // se selecciona la casilla en el fotograma siguiente (si no se ha arrastrado para elegir texto)
              const at = el.selectionStart ?? 0
              if (el.selectionEnd !== at) return
              const pick = (): void => {
                const f = refFields(el.value)
                if (!f || document.activeElement !== el) return
                const k = fieldAt(f, at)
                el.setSelectionRange(f[k][0], f[k][1])
              }
              // ya mismo (por si se teclea enseguida) y otra vez en el fotograma siguiente, por si Chromium movió el cursor
              pick()
              // solo si desde el clic no se ha escrito nada (si no, devolvía la selección al libro con el ordenador lento)
              const v0 = el.value
              requestAnimationFrame(() => {
                if (el.value === v0 && el.selectionStart === el.selectionEnd) pick()
              })
            }}
            onBlur={() => {
              if (!hits && !q.trim()) setQ(refText)
            }}
            onKeyDown={(e) => {
              const el = e.currentTarget
              // Como EasyWorship: tres casillas (libro, capítulo, versículo). Ver refKey (refKeyDown) en shared/bibleRef.ts.
              if (!words && !e.ctrlKey && !e.altKey && !e.metaKey) {
                const r = refKeyDown(el.value, el.selectionStart ?? 0, el.selectionEnd ?? 0, e.key, books, refLimits(el.value))
                if (r) {
                  e.preventDefault()
                  if (r === 'nope') {
                    el.classList.remove('nope')
                    void el.offsetWidth
                    el.classList.add('nope')
                  } else if (r === 'join') joinNext(el)
                  else if (r !== 'ignore') {
                    const changed = r.value !== el.value
                    el.value = r.value
                    el.setSelectionRange(r.selStart, r.selEnd)
                    if (changed) setQ(r.value)
                  }
                  return
                }
              }
              if (e.key === 'Enter') {
                e.preventDefault()
                void goRef()
                return
              }
              // Espacio o →: libro → capítulo → versículo mientras se escribe una cita a mano (cuadro sin cita completa)
              if (!words && (e.key === ' ' || e.key === 'ArrowRight') && el.selectionEnd === el.value.length) {
                const step = nextStep(el.value, books)
                if (!step) return
                e.preventDefault()
                el.value = step.text
                el.setSelectionRange(step.text.length, step.text.length)
                setQ(step.text)
                if (step.kind === 'book') goTo(step.book, 1)
                else {
                  const c = Number(/(\d+):$/.exec(step.text)?.[1])
                  if (c && bookInfo && c <= bookInfo.chapters) goTo(book, c)
                }
              }
            }}
            placeholder={words ? 'Palabras de un versículo (p. ej. amor paciente) · Intro busca' : 'Libro capítulo:versículo (p. ej. Juan 3:16) · Intro proyecta'}
            aria-label="Buscar en la Biblia"
          />
          {hits && <button className="ghost icon" onClick={() => { setHits(null); setMessage(''); setQ(words ? '' : refText) }} aria-label="Cerrar la búsqueda"><X size={13} /></button>}
          <button
            className={'icon bible-mode' + (words ? ' words' : '')}
            onClick={() => {
              const next = !words
              setWords(next)
              setHits(null)
              setMessage('')
              setQ(next ? '' : refText)
              requestAnimationFrame(() => searchRef.current?.focus())
            }}
            title={words ? 'Volver a las citas bíblicas (Juan 3:16)' : 'Buscar palabras dentro de los versículos'}
            aria-label={words ? 'Volver a las citas bíblicas' : 'Buscar palabras'}
          >
            {words ? <BookOpen size={15} /> : <Search size={15} />}
          </button>
        </div>
        <button className={'bible-insight' + (insight ? ' on' : '')} onClick={() => setInsight((v) => !v)} aria-pressed={insight}
          title="INSIGHT: encuentra pasajes por tema o idea (arrepentimiento, Dios no me abandona…), aunque no usen esas palabras">
          <Sparkles size={14} /> INSIGHT
        </button>
        <span className="spacer" />
        <button className="icon" disabled={!passage} onClick={() => passage && remember('favorite', passage)} title="Guardar en favoritos">
          <Star size={15} className={'star' + (isFav ? ' on' : '')} fill={isFav ? 'currentColor' : 'none'} />
        </button>
        <button disabled={!passage} onClick={addToService} title="Añade el pasaje elegido al servicio"><ListPlus size={15} /> Añadir al servicio</button>
        <button className="go-live" disabled={!passage} onClick={() => showNow()} title="Proyecta el pasaje elegido ahora mismo">Proyectar ahora</button>
      </div>

      {menu && <ContextMenu at={menu} items={menu.items} onClose={() => setMenu(null)} />}
      <div className="bible-area">
      <Group orientation="horizontal" className="bible" id={`gf-bible-${showBooks ? 1 : 0}${showChapters ? 1 : 0}`} defaultLayout={layout.defaultLayout} onLayoutChanged={layout.onLayoutChanged}>
        {showBooks && (
          <>
            <Panel id="books" defaultSize="14" minSize="8" className="bcol books">
              <div role="listbox" aria-label="Libros">
                {books.map((b) => (
                  <div key={b.number} role="option" aria-selected={b.number === book} className={'bi' + (b.number === book ? ' sel' : '') + (b.number === 40 ? ' nt' : '')} onClick={() => goTo(b.number, 1)}>
                    {b.name}
                  </div>
                ))}
              </div>
            </Panel>
            <Separator />
          </>
        )}
        {showChapters && (
          <>
            <Panel id="chapters" defaultSize="11" minSize="6" className="bcol chapters">
              <div className="chgrid" aria-label="Capítulos">
                {Array.from({ length: bookInfo?.chapters ?? 0 }, (_, i) => i + 1).map((c) => (
                  <button key={c} className={'ch' + (c === chapter ? ' sel' : '')} onClick={() => goTo(book, c)}>{c}</button>
                ))}
              </div>
            </Panel>
            <Separator />
          </>
        )}
        <Panel id="verses" minSize="30" className="bcol verses">
          <div className="bhead">
            {!hits && (
              <span className="chnav">
                <button className="ghost icon" onClick={() => chapterStep(-1)} title="Capítulo anterior" aria-label="Capítulo anterior"><ChevronLeft size={14} /></button>
                <button className="ghost icon" onClick={() => chapterStep(1)} title="Capítulo siguiente" aria-label="Capítulo siguiente"><ChevronRight size={14} /></button>
              </span>
            )}
            {hits ? `${hits.total} resultados${hits.total > hits.list.length ? ` (se muestran ${hits.list.length})` : ''}` : `${bookInfo?.name ?? ''} ${chapter}`}
            {passage && !hits && <span className="muted"> · elegido: {passage.reference}</span>}
          </div>
          {message && <div className="empty">{message}</div>}
          {hits ? (
            hits.list.map((h, i) => (
              <div key={i} className={'vr hit' + (h.book === book && h.chapter === chapter && sel?.from === h.verse ? ' sel' : '')}
                onClick={() => pickHit(h)} onDoubleClick={() => showHit(h)} title="Clic: ver en Preparado · Doble clic: proyectar">
                <b>{h.reference}</b> {h.text}
              </div>
            ))
          ) : (
            verses.map((v) => {
              const on = !!sel && v.chapter === chapter && v.verse >= sel.from && v.verseTo <= sel.to
              return (
                <div
                  key={`${v.chapter}:${v.verse}`}
                  data-ch={v.chapter}
                  className={'vr' + (on ? ' sel' : '')}
                  {...serviceDrag(() => {
                    // se arrastra la selección entera si el versículo está dentro; si no, solo ese versículo
                    if (!bibleId) return null
                    const from = on && sel ? sel.from : v.verse
                    const to = on && sel ? sel.to : v.verseTo
                    const name = books.find((b) => b.number === book)?.name ?? passage?.bookName ?? ''
                    const abbrev = tabs.find((t) => t.id === bibleId)?.abbrev ?? ''
                    return { kind: 'bible', title: `${name} ${v.chapter}:${from}${to !== from ? `-${to}` : ''} (${abbrev})`, data: { bibleId, book, chapter: v.chapter, from, to } }
                  })}
                  onClick={(e) => clickVerse(v, e.shiftKey)}
                  onMouseDown={(e) =>
                    armPrepared(e, (k) => {
                      // ¿este versículo ya estaba en Preparado (solo o dentro del pasaje preparado)?
                      const pre = `bible:${bibleId}:${book}:${v.chapter}:`
                      if (!k?.startsWith(pre)) return false
                      const [a, z] = k.slice(pre.length).split('-').map(Number)
                      return v.verse >= a && v.verse <= z
                    })
                  }
                  onDoubleClick={() => projectIfArmed()}
                  title="Clic: preparar · Doble clic: proyectar · Mayús+clic: elegir varios"
                >
                  <sup>{v.chapter}:{v.verseTo !== v.verse ? `${v.verse}-${v.verseTo}` : v.verse}</sup> {v.text || <span className="muted">(agrupado con el anterior)</span>}
                </div>
              )
            })
          )}
        </Panel>
        <Separator />
        <Panel id="marks" defaultSize="16" minSize="10" className="bcol marks">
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
        </Panel>
      </Group>
      <Suspense fallback={null}>
      {insight && bibleId && (
        <InsightPanel
          bibles={visibleTabs}
          bibleId={bibleId}
          onClose={closeInsight}
          onOpen={(r, bid) => {
            if (bid !== bibleId) void updateSettings({ bible: { currentId: bid } })
            goTo(r.book, r.chapter, r.from, r.to)
          }}
        />
      )}
      </Suspense>
      </div>
      <div className="bible-foot">{bible?.copyright || `${bible?.name ?? ''}`}</div>
    </>
  )
}
