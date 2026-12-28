import { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react'
import { ListPlus, Pencil, Plus, Search, Star, Trash2 } from 'lucide-react'
import type { Song, SongSummary } from '@shared/types'
import { api, errMsg } from '../../api'
import { useApp } from '../../state/AppState'
import { songToPresentation } from '../../state/loaders'
import { projection } from '../../state/projection'
import { listen } from '../../utils/events'
import { serviceDrag } from '../../utils/serviceDrag'
import { armPrepared, enterPrepared, projectIfArmed, typeAhead } from '../../utils/prepareThenProject'
import { ContextMenu } from '../media/MediaTile'
// se carga la primera vez que se abre (menos memoria al arrancar)
const SongEditor = lazy(() => import('./SongEditor').then((m) => ({ default: m.SongEditor })))
import { takeNewSongTitle } from '../../utils/newSong'

/**
 * Biblioteca de canciones: lista a todo el ancho. Al elegir una canción, sus diapositivas aparecen en «Preparado»
 * (como en los programas de proyección habituales); doble clic la proyecta al momento. Al servicio: botón, arrastrar o clic derecho. Las acciones están en la barra de la biblioteca.
 */
export function SongsLibrary(): JSX.Element {
  const { run, service, setService, notify, songsRevision, bumpSongs, settings, selectItem } = useApp()
  const [q, setQ] = useState('')
  const [onlyFav, setOnlyFav] = useState(false)
  const [rows, setRows] = useState<SongSummary[]>([])
  const [selId, setSelId] = useState<string | null>(null)
  const [editor, setEditor] = useState<Song | 'new' | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)
  const [ctx, setCtx] = useState<{ s: SongSummary; x: number; y: number } | null>(null)
  const sel = rows.find((r) => r.id === selId) ?? null

  const load = useCallback(async () => {
    const list = await run(() => api('songs:list', { q: q.trim() || undefined, favorites: onlyFav || undefined }))
    if (list) setRows(list)
  }, [q, onlyFav, run])

  useEffect(() => {
    const t = setTimeout(load, 120)
    return () => clearTimeout(t)
  }, [load, songsRevision])

  const [newTitle, setNewTitle] = useState('')
  useEffect(
    () =>
      listen('new-song', () => {
        setNewTitle(takeNewSongTitle())
        setEditor('new')
      }),
    []
  )
  useEffect(() => listen('focus-search', () => searchRef.current?.focus()), [])

  const pick = (id: string): void => {
    setSelId(id)
    selectItem(null)
    songToPresentation(id, settings)
      .then((p) => projection.setPreview(p))
      .catch((e) => notify(errMsg(e), 'error'))
  }

  // Si se edita la canción que está en Preparado (o se cambia «Mostrar autor y copyright»), se actualiza.
  useEffect(() => {
    const key = projection.get().preview?.key
    if (selId && key === `song:${selId}` && !projection.get().previewItemId)
      void songToPresentation(selId, settings).then((p) => projection.setPreview(p, null, projection.get().previewIndex)).catch(() => {})
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [songsRevision, settings?.songs.showCredits])

  const addToService = (s: { id: string; title: string }): void => {
    if (!service) return
    void run(async () => {
      setService(await api('services:addItem', service.id, { kind: 'song', refId: s.id, title: s.title }))
      notify(`Añadida al servicio: ${s.title}`)
    })
  }
  const toggleFav = (s: SongSummary): void =>
    void run(async () => {
      await api('songs:setFavorite', s.id, !s.favorite)
      bumpSongs()
    })
  const edit = (id: string): void => void run(async () => setEditor(await api('songs:get', id)))
  const remove = (s: SongSummary): void => {
    if (!confirm(`¿Eliminar la canción «${s.title}»? Se puede recuperar desde Editar → Papelera.`)) return
    void run(async () => {
      await api('songs:remove', s.id)
      if (projection.get().preview?.key === `song:${s.id}`) projection.setPreview(null)
      setSelId(null)
      bumpSongs()
    }, 'Canción eliminada')
  }

  // teclado en la lista: flechas, Intro (preparar / proyectar) y buscar escribiendo («sub» → «Sublime gracia»)
  const onListKey = (e: React.KeyboardEvent): void => {
    const at = rows.findIndex((r) => r.id === selId)
    let to = -1
    if (e.key === 'ArrowDown') to = Math.min(rows.length - 1, at + 1)
    else if (e.key === 'ArrowUp') to = Math.max(0, at - 1)
    else if (e.key === 'Enter' && sel) {
      e.preventDefault()
      e.stopPropagation()
      enterPrepared(`song:${sel.id}`, () => pick(sel.id))
      return
    } else {
      const i = typeAhead(e, rows.map((r) => r.title))
      if (i === null) return
      to = i
    }
    e.preventDefault()
    e.stopPropagation()
    if (to < 0 || rows[to].id === selId) return
    pick(rows[to].id)
    document.querySelector(`[data-song-row="${rows[to].id}"]`)?.scrollIntoView({ block: 'nearest' })
  }

  return (
    <>
      <div className="lib-tools">
        <div className="search">
          <Search size={14} />
          <input
            ref={searchRef}
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Buscar por título, autor, letra o etiqueta…  (Ctrl+F)"
            aria-label="Buscar canciones"
          />
        </div>
        <div className="seg" role="group" aria-label="Filtro">
          <button className={onlyFav ? '' : 'on'} onClick={() => setOnlyFav(false)}>Todas</button>
          <button className={onlyFav ? 'on' : ''} onClick={() => setOnlyFav(true)}>
            <Star size={12} /> Favoritas
          </button>
        </div>
        <span className="tool-sep" />
        <button disabled={!sel} onClick={() => sel && addToService(sel)} title="Añade la canción elegida al servicio (también arrastrándola o con el clic derecho)">
          <ListPlus size={15} /> Añadir al servicio
        </button>
        <button disabled={!sel} onClick={() => sel && edit(sel.id)} title="Editar la letra y los datos de la canción elegida">
          <Pencil size={14} /> Editar
        </button>
        <button className="icon danger" disabled={!sel} onClick={() => sel && remove(sel)} title="Eliminar la canción elegida">
          <Trash2 size={15} />
        </button>
        <span className="spacer" />
        <span className="muted" style={{ fontSize: 12 }}>{rows.length} canciones</span>
        <button className="primary" onClick={() => setEditor('new')}>
          <Plus size={15} /> Nueva canción
        </button>
      </div>
      <div className="panel-body song-list" style={{ flex: 1, minHeight: 0 }} tabIndex={0} onKeyDown={onListKey} aria-label="Lista de canciones: escriba para buscar, Intro para preparar o proyectar">
        {rows.length === 0 ? (
          <div className="empty">
            <h4>{q || onlyFav ? 'Sin resultados' : 'Todavía no hay canciones'}</h4>
            {q || onlyFav ? 'Prueba con otras palabras. La búsqueda no distingue acentos ni mayúsculas.' : 'Crea la primera con «Nueva canción».'}
          </div>
        ) : (
          <table className="grid">
            <thead>
              <tr>
                <th style={{ width: 34 }} aria-label="Favorita" />
                <th>Título</th>
                <th style={{ width: '28%' }}>Autor</th>
                <th style={{ width: '24%' }}>Etiquetas</th>
                <th style={{ width: 110 }}>Modificada</th>
              </tr>
            </thead>
            <tbody>
              {rows.map((s) => (
                <tr
                  key={s.id}
                  className={'r' + (s.id === selId ? ' sel' : '')}
                  data-song-row={s.id}
                  onMouseDown={(e) => armPrepared(e, (k) => k === `song:${s.id}`)}
                  onClick={() => pick(s.id)}
                  onDoubleClick={() => projectIfArmed()}
                  onContextMenu={(e) => {
                    e.preventDefault()
                    pick(s.id)
                    setCtx({ s, x: e.clientX, y: e.clientY })
                  }}
                  {...serviceDrag(() => ({ kind: 'song', refId: s.id, title: s.title }))}
                  title="Clic: preparar · Doble clic: proyectar · Arrastrar: al servicio"
                >
                  <td>
                    <button className="ghost icon" onClick={(e) => { e.stopPropagation(); toggleFav(s) }} aria-label="Favorita" title="Marcar como favorita">
                      <Star size={14} className={'star' + (s.favorite ? ' on' : '')} fill={s.favorite ? 'currentColor' : 'none'} />
                    </button>
                  </td>
                  <td><b style={{ fontWeight: 600 }}>{s.title}</b></td>
                  <td className="muted">{s.author}</td>
                  <td>{s.tags.map((t) => <span key={t} className="tag-chip">{t}</span>)}</td>
                  <td className="muted">{new Date(s.updatedAt).toLocaleDateString('es-ES')}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {ctx && (
        <ContextMenu
          at={ctx}
          onClose={() => setCtx(null)}
          items={[
            { label: 'Proyectar ahora', onClick: () => void songToPresentation(ctx.s.id, settings).then((p) => projection.showNow(p)).catch((e) => notify(errMsg(e), 'error')) },
            { label: 'Añadir al servicio', onClick: () => addToService(ctx.s) },
            { label: 'Editar', onClick: () => edit(ctx.s.id) },
            { label: ctx.s.favorite ? 'Quitar de favoritas' : 'Marcar como favorita', onClick: () => toggleFav(ctx.s) },
            { label: 'Eliminar', onClick: () => remove(ctx.s) }
          ]}
        />
      )}
      <Suspense fallback={null}>
      {editor && (
        <SongEditor
          song={editor === 'new' ? null : editor}
          initialTitle={editor === 'new' ? newTitle : undefined}
          onClose={() => setEditor(null)}
          onSaved={(s) => {
            setEditor(null)
            bumpSongs()
            pick(s.id)
          }}
        />
      )}
      </Suspense>
    </>
  )
}
