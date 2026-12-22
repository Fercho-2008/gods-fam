/**
 * GOD'S FAM INSIGHT: búsqueda por temas dentro de la Biblia (panel lateral que se abre y se cierra).
 * El motor (src/shared/insight) solo recomienda citas y explica la relación; el texto sale SIEMPRE de la Biblia instalada
 * (canal `bibles:passage`, el mismo que usa la Biblia). Añadir al servicio usa el mismo elemento `bible` de siempre.
 */
import { useEffect, useMemo, useRef, useState } from 'react'
import { ArrowLeft, BookOpen, Check, Columns2, ListPlus, Search, Sparkles, X } from 'lucide-react'
import type { BibleInfo, BiblePassage } from '@shared/types'
import { refLabel, type InsightRef } from '@shared/insight/books'
import { allTopics, buildIndex, NATURE_LABEL, RELATION_LABEL, RELEVANCE_LABEL, search, searchTopic, type InsightAnswer, type InsightResult } from '@shared/insight/engine'
import { api, errMsg } from '../../api'
import { useApp } from '../../state/AppState'
import { serviceDrag } from '../../utils/serviceDrag'
import './insight.css'

const index = buildIndex()
const PAGE = 8

type Loaded = { passage: BiblePassage } | { error: string }

interface Props {
  bibles: BibleInfo[]
  bibleId: string
  onOpen(ref: InsightRef, bibleId: string): void
  onClose(): void
}

export function InsightPanel({ bibles, bibleId: startBible, onOpen, onClose }: Props): JSX.Element {
  const { service, setService, run, notify } = useApp()
  const [q, setQ] = useState('')
  const [history, setHistory] = useState<InsightAnswer[]>([])
  const answer = history[history.length - 1] ?? null
  const [shown, setShown] = useState(PAGE)
  const [bibleId, setBibleId] = useState(startBible)
  const [texts, setTexts] = useState<Record<string, Loaded>>({})
  const [open, setOpen] = useState<Record<string, boolean>>({})
  const [compare, setCompare] = useState<string | null>(null)
  const [picked, setPicked] = useState<InsightResult[]>([])
  const [confirm, setConfirm] = useState(false)
  const inputRef = useRef<HTMLInputElement>(null)
  const topicsList = useMemo(() => allTopics(index), [])
  const bible = bibles.find((b) => b.id === bibleId) ?? bibles[0]

  useEffect(() => inputRef.current?.focus(), [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent): void => {
      if (e.key === 'Escape' && !document.querySelector('[data-modal-open]')) {
        e.stopPropagation()
        onClose()
      }
    }
    window.addEventListener('keydown', onKey, true)
    return () => window.removeEventListener('keydown', onKey, true)
  }, [onClose])

  const go = (a: InsightAnswer): void => {
    setHistory((h) => [...h.slice(-19), a])
    setShown(PAGE)
    setCompare(null)
    setConfirm(false)
  }
  const doSearch = (text = q): void => {
    if (text.trim()) go(search(index, text.trim()))
  }
  const doTopic = (id: string, name: string): void => {
    setQ(name)
    go(searchTopic(index, id))
  }
  const back = (): void => {
    setHistory((h) => h.slice(0, -1))
    setShown(PAGE)
    setCompare(null)
    const prev = history[history.length - 2]
    setQ(prev?.query ?? '')
  }

  const visible = answer?.results.slice(0, shown) ?? []
  // texto de los pasajes a la vista (desde la Biblia instalada)
  const loadKey = (bid: string, r: InsightResult): string => `${bid}|${r.key}`
  const need = (bid: string, list: InsightResult[]): void => {
    for (const r of list) {
      const k = loadKey(bid, r)
      if (texts[k]) continue
      api('bibles:passage', bid, r.ref)
        .then((passage) => setTexts((t) => ({ ...t, [k]: { passage } })))
        .catch((e) => setTexts((t) => ({ ...t, [k]: { error: errMsg(e) } })))
    }
  }
  useEffect(() => {
    if (bible) need(bible.id, visible)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [answer, shown, bible?.id])
  useEffect(() => {
    const r = visible.find((x) => x.key === compare)
    if (r) for (const b of bibles) need(b.id, [r])
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [compare])

  const missingText = (b: BibleInfo, r: InsightResult, l: Loaded | undefined): string | null => {
    if (!l) return null
    if ('error' in l) return r.ref.book < 40 && /NVIS/i.test(b.abbrev) ? `${b.abbrev} solo tiene el Nuevo Testamento.` : `No está en ${b.abbrev}: ${l.error}`
    const last = l.passage.verses[l.passage.verses.length - 1]
    if (last && last.verseTo < r.ref.to - 1) return `En ${b.abbrev} el pasaje está incompleto (llega al versículo ${last.verseTo}).`
    return null
  }

  // ---------------------------------------------------------------- añadir al servicio (mismo elemento «bible»)
  const inService = (p: BiblePassage): boolean =>
    !!service?.items.some((it) => {
      if (it.kind !== 'bible') return false
      const d = it.data as { bibleId?: string; book?: number; chapter?: number; from?: number; to?: number }
      return d.bibleId === p.bibleId && d.book === p.book && d.chapter === p.chapter && d.from === p.from && d.to === p.to
    })
  const passageOf = (r: InsightResult): BiblePassage | null => {
    const l = bible ? texts[loadKey(bible.id, r)] : undefined
    return l && 'passage' in l ? l.passage : null
  }
  const addAll = async (list: InsightResult[]): Promise<void> => {
    if (!service || !bible) return
    let svc = service
    const added: string[] = []
    const skipped: string[] = []
    for (const r of list) {
      let p = passageOf(r)
      if (!p) {
        try {
          p = await api('bibles:passage', bible.id, r.ref)
        } catch {
          skipped.push(`${refLabel(r.ref)} (no está en ${bible.abbrev})`)
          continue
        }
      }
      const dup = svc.items.some((it) => {
        const d = it.data as { bibleId?: string; book?: number; chapter?: number; from?: number; to?: number }
        return it.kind === 'bible' && d.bibleId === p!.bibleId && d.book === p!.book && d.chapter === p!.chapter && d.from === p!.from && d.to === p!.to
      })
      if (dup) {
        skipped.push(`${p.reference} (ya está en el servicio)`)
        continue
      }
      const title = `${p.reference} (${p.bibleAbbrev})`
      svc = await api('services:addItem', svc.id, { kind: 'bible', title, data: { bibleId: p.bibleId, book: p.book, chapter: p.chapter, from: p.from, to: p.to } })
      added.push(title)
    }
    setService(svc)
    if (added.length) notify(added.length === 1 ? `Añadido al servicio: ${added[0]}` : `Añadidos al servicio (${added.length}): ${added.join(', ')}`)
    if (skipped.length) notify(`No se añadió: ${skipped.join('; ')}`, 'error')
  }
  const toggle = (r: InsightResult): void => setPicked((p) => (p.some((x) => x.key === r.key) ? p.filter((x) => x.key !== r.key) : [...p, r]))

  return (
    <aside className="insight" aria-label="GOD'S FAM INSIGHT">
      <form className="in-head" onSubmit={(e) => { e.preventDefault(); doSearch() }}>
        <Sparkles size={15} className="in-spark" />
        <b title="GOD'S FAM INSIGHT: pasajes por tema">INSIGHT</b>
        <div className="in-search">
          <Search size={13} />
          <input ref={inputRef} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Un tema o una idea: perdón, Dios no me abandona…" aria-label="Tema a buscar" />
        </div>
        <button type="submit" className="primary" disabled={!q.trim()}>Buscar</button>
        <button type="button" className="ghost icon" onClick={onClose} title="Cerrar INSIGHT (Esc)" aria-label="Cerrar INSIGHT"><X size={15} /></button>
      </form>

      <div className="in-bar">
        {history.length > 1 ? (
          <button className="ghost in-back" onClick={back}><ArrowLeft size={14} /> «{history[history.length - 2].query}»</button>
        ) : (
          <span className="in-note">Busca por significado, no por palabras exactas</span>
        )}
        <span className="spacer" />
        <label className="in-tr">
          Traducción
          <select value={bible?.id} onChange={(e) => setBibleId(e.target.value)} aria-label="Traducción para el texto y el servicio">
            {bibles.map((b) => <option key={b.id} value={b.id}>{b.abbrev}</option>)}
          </select>
        </label>
      </div>

      <div className="in-body">
        {!answer && (
          <div className="in-explore">
            <p>Escribe un tema, una enseñanza o una situación. INSIGHT relaciona ideas: «Volver a Dios» encuentra al hijo pródigo aunque el texto no diga esas palabras.</p>
            <h4>Explorar temas</h4>
            <div className="in-chips">
              {topicsList.map((t) => <button key={t.id} className="in-chip" onClick={() => doTopic(t.id, t.name)}>{t.name}</button>)}
            </div>
          </div>
        )}

        {answer && (
          <>
            {answer.topics.length > 0 && (
              <div className="in-found">Tema: {answer.topics.map((t) => <b key={t.id}>{t.name}</b>)}</div>
            )}
            {answer.results.length === 0 && (
              <div className="in-empty">
                <p>No hay pasajes revisados para «{answer.query}». INSIGHT prefiere no mostrar nada antes que citas dudosas.</p>
                {answer.suggestions.length > 0 && (
                  <>
                    <h4>¿Quizá buscabas?</h4>
                    <div className="in-chips">{answer.suggestions.map((s) => <button key={s.id} className="in-chip" onClick={() => doTopic(s.id, s.name)}>{s.name}</button>)}</div>
                  </>
                )}
              </div>
            )}

            <ol className="in-results">
              {visible.map((r) => {
                const l = bible ? texts[loadKey(bible.id, r)] : undefined
                const p = l && 'passage' in l ? l.passage : null
                const miss = bible ? missingText(bible, r, l) : null
                const pickN = picked.findIndex((x) => x.key === r.key)
                const long = (p?.verses.length ?? 0) > 3
                return (
                  <li key={r.key} className={`in-res rel-${r.relevance}` + (pickN >= 0 ? ' picked' : '')}
                    {...serviceDrag(() => (p ? { kind: 'bible', title: `${p.reference} (${p.bibleAbbrev})`, data: { bibleId: p.bibleId, book: p.book, chapter: p.chapter, from: p.from, to: p.to } } : null))}
                    title={p ? 'Arrástralo al servicio para añadirlo en ese sitio' : undefined}>
                    <div className="in-res-top">
                      <button className={'in-pick' + (pickN >= 0 ? ' on' : '')} onClick={() => toggle(r)} title={pickN >= 0 ? 'Quitar de la selección' : 'Seleccionar para añadir varios en orden'} aria-pressed={pickN >= 0}>
                        {pickN >= 0 ? pickN + 1 : <Check size={12} />}
                      </button>
                      <button className="in-ref" onClick={() => bible && onOpen(r.ref, bible.id)} title="Abrir en la Biblia">{p?.reference ?? refLabel(r.ref)}</button>
                      <span className={`in-rel rel-${r.relevance}`}>{RELEVANCE_LABEL[r.relevance]}</span>
                    </div>
                    <div className="in-meta">
                      {NATURE_LABEL[r.nature]} · {r.indirect ? <>por relación con <b>{r.topicName}</b></> : <>tema <b>{r.topicName}</b></>}
                      {r.alsoIn.length > 0 && <> · también en {r.alsoIn.join(', ')}</>}
                    </div>
                    <p className="in-why">{r.why}</p>
                    {miss ? (
                      <p className="in-miss">{miss}</p>
                    ) : p ? (
                      <div className={'in-text' + (long && !open[r.key] ? ' clamp' : '')}>
                        {p.verses.map((v) => <span key={v.verse}><sup>{v.verse}{v.verseTo !== v.verse ? `-${v.verseTo}` : ''}</sup>{v.text} </span>)}
                        <i className="in-ab">({p.bibleAbbrev})</i>
                      </div>
                    ) : (
                      <p className="in-loading">Cargando el texto…</p>
                    )}
                    {compare === r.key && (
                      <div className="in-compare">
                        {bibles.map((b) => {
                          const lb = texts[loadKey(b.id, r)]
                          const mb = missingText(b, r, lb)
                          return (
                            <div key={b.id} className="in-cmp-row">
                              <b>{b.abbrev}</b>
                              <span>{!lb ? 'Cargando…' : mb ? <em>{mb}</em> : 'passage' in lb ? lb.passage.verses.map((v) => v.text).join(' ') : ''}</span>
                            </div>
                          )
                        })}
                      </div>
                    )}
                    <div className="in-actions">
                      {long && !miss && p && <button className="ghost" onClick={() => setOpen((o) => ({ ...o, [r.key]: !o[r.key] }))}>{open[r.key] ? 'Mostrar menos' : 'Mostrar todo'}</button>}
                      <button className="ghost" onClick={() => setCompare(compare === r.key ? null : r.key)} aria-pressed={compare === r.key}><Columns2 size={13} /> Comparar</button>
                      <button className="ghost" onClick={() => bible && onOpen(r.ref, bible.id)}><BookOpen size={13} /> Abrir</button>
                      <span className="spacer" />
                      <button disabled={!!miss || (p ? inService(p) : false)} onClick={() => void run(() => addAll([r]))} title={p && inService(p) ? 'Ya está en el servicio' : 'Añadir al servicio'}>
                        <ListPlus size={14} /> {p && inService(p) ? 'En el servicio' : 'Añadir'}
                      </button>
                    </div>
                  </li>
                )
              })}
            </ol>
            {answer.results.length > shown && (
              <button className="in-more" onClick={() => setShown((s) => s + PAGE)}>Ver más pasajes ({answer.results.length - shown})</button>
            )}

            {answer.related.length > 0 && (
              <div className="in-related">
                <h4>Conceptos relacionados</h4>
                <div className="in-chips">
                  {answer.related.map((c) => (
                    <button key={c.id} className={'in-chip k-' + c.kind} onClick={() => doTopic(c.id, c.name)} title={RELATION_LABEL[c.kind]}>
                      {c.name}
                      <small>{RELATION_LABEL[c.kind]}</small>
                    </button>
                  ))}
                </div>
              </div>
            )}
            <p className="in-legal">Las citas y explicaciones vienen de una base temática revisada; el texto bíblico es el de tu Biblia instalada.</p>
          </>
        )}
      </div>

      {picked.length > 0 && (
        <footer className="in-foot">
          {confirm ? (
            <div className="in-confirm">
              <p>Se añadirán al final del servicio, en este orden ({bible?.abbrev}):</p>
              <ol>{picked.map((r) => <li key={r.key}>{refLabel(r.ref)}</li>)}</ol>
              <p className="in-note">Los que ya estén en el servicio no se repiten.</p>
              <div className="in-foot-row">
                <button className="primary" onClick={() => void run(async () => { await addAll(picked); setPicked([]); setConfirm(false) })}>Sí, añadir</button>
                <button className="ghost" onClick={() => setConfirm(false)}>Volver</button>
              </div>
            </div>
          ) : (
            <div className="in-foot-row">
              <button className="primary" onClick={() => setConfirm(true)}><ListPlus size={14} /> Añadir al servicio</button>
              <span>{picked.length} seleccionado{picked.length > 1 ? 's' : ''}</span>
              <button className="ghost" onClick={() => setPicked([])}>Quitar selección</button>
            </div>
          )}
        </footer>
      )}
    </aside>
  )
}

