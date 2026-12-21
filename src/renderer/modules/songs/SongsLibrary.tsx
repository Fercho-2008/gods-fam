import { useCallback, useEffect, useRef, useState } from 'react'
import { Group, Panel, Separator } from 'react-resizable-panels'
import { ListPlus, Pencil, Plus, Search, Star, Trash2 } from 'lucide-react'
import type { Song, SongSummary } from '@shared/types'
import { api } from '../../api'
import { useApp } from '../../state/AppState'
import { listen } from '../../utils/events'
import { SongDialog } from './SongDialog'

export function SongsLibrary(): JSX.Element {
  const { run, service, setService, notify, songsRevision, bumpSongs } = useApp()
  const [q, setQ] = useState('')
  const [onlyFav, setOnlyFav] = useState(false)
  const [rows, setRows] = useState<SongSummary[]>([])
  const [selId, setSelId] = useState<string | null>(null)
  const [song, setSong] = useState<Song | null>(null)
  const [editor, setEditor] = useState<Song | 'new' | null>(null)
  const searchRef = useRef<HTMLInputElement>(null)

  const load = useCallback(async () => {
    const list = await run(() => api('songs:list', { q: q.trim() || undefined, favorites: onlyFav || undefined }))
    if (list) setRows(list)
  }, [q, onlyFav, run])

  useEffect(() => {
    const t = setTimeout(load, 120)
    return () => clearTimeout(t)
  }, [load, songsRevision])

  useEffect(() => {
    if (!selId) return setSong(null)
    void api('songs:get', selId).then(setSong).catch(() => setSong(null))
  }, [selId, songsRevision])

  useEffect(() => listen('new-song', () => setEditor('new')), [])
  useEffect(() => listen('focus-search', () => searchRef.current?.focus()), [])

  const addToService = (s: { id: string; title: string }): void => {
    if (!service) return
    void run(async () => {
      setService(await api('services:addItem', service.id, { kind: 'song', refId: s.id, title: s.title }))
      notify(`Añadida al servicio: ${s.title}`)
    })
  }
  const toggleFav = (s: SongSummary | Song): void =>
    void run(async () => {
      await api('songs:setFavorite', s.id, !s.favorite)
      bumpSongs()
    })
  const remove = (s: Song): void => {
    if (!confirm(`¿Eliminar la canción «${s.title}»? Esta acción no se puede deshacer (queda en las copias de seguridad).`)) return
    void run(async () => {
      await api('songs:remove', s.id)
      setSelId(null)
      bumpSongs()
    }, 'Canción eliminada')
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
        <button disabled title="Carpetas y categorías: llegará pronto">Carpetas</button>
        <button disabled title="Importar canciones: llegará pronto">Importar</button>
        <span className="spacer" />
        <span className="muted" style={{ fontSize: 12 }}>{rows.length} canciones</span>
        <button className="primary" onClick={() => setEditor('new')}>
          <Plus size={15} /> Nueva canción
        </button>
      </div>
      <Group orientation="horizontal" id="gf-songs" style={{ flex: 1, minHeight: 0 }}>
        <Panel id="list" defaultSize="60" minSize="30">
          <div className="panel-body" style={{ height: '100%' }}>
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
                    <th style={{ width: '30%' }}>Autor</th>
                    <th style={{ width: '24%' }}>Etiquetas</th>
                  </tr>
                </thead>
                <tbody>
                  {rows.map((s) => (
                    <tr
                      key={s.id}
                      className={'r' + (s.id === selId ? ' sel' : '')}
                      onClick={() => setSelId(s.id)}
                      onDoubleClick={() => addToService(s)}
                      title="Doble clic para añadir al servicio"
                    >
                      <td>
                        <button className="ghost icon" onClick={(e) => { e.stopPropagation(); toggleFav(s) }} aria-label="Favorita">
                          <Star size={14} className={'star' + (s.favorite ? ' on' : '')} fill={s.favorite ? 'currentColor' : 'none'} />
                        </button>
                      </td>
                      <td><b style={{ fontWeight: 600 }}>{s.title}</b></td>
                      <td className="muted">{s.author}</td>
                      <td>{s.tags.map((t) => <span key={t} className="tag-chip">{t}</span>)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            )}
          </div>
        </Panel>
        <Separator />
        <Panel id="detail" defaultSize="40" minSize="22">
          {song ? (
            <div className="detail">
              <div className="panel-head"><h2>Canción seleccionada</h2></div>
              <div style={{ padding: '10px 12px 8px', borderBottom: '1px solid var(--seam)' }}>
                <h3>{song.title}</h3>
                <div className="meta">{[song.author, song.copyright, song.ccli && `CCLI ${song.ccli}`].filter(Boolean).join(' · ') || 'Sin autor'}</div>
                <div className="row" style={{ marginTop: 8 }}>
                  <button className="primary" onClick={() => addToService(song)}><ListPlus size={15} /> Añadir al servicio</button>
                  <button onClick={() => setEditor(song)}><Pencil size={14} /> Editar</button>
                  <button className="icon" onClick={() => toggleFav(song)} title="Favorita">
                    <Star size={15} className={'star' + (song.favorite ? ' on' : '')} fill={song.favorite ? 'currentColor' : 'none'} />
                  </button>
                  <span className="spacer" />
                  <button className="icon danger" onClick={() => remove(song)} title="Eliminar canción"><Trash2 size={15} /></button>
                </div>
              </div>
              <div className="lyrics-preview">
                {song.lyrics ? song.lyrics.split('\n').map((l, i) =>
                  /^\[.+\]$/.test(l.trim()) ? <div key={i} className="sec">{l.trim().slice(1, -1)}</div> : <div key={i}>{l || '\u00a0'}</div>
                ) : <span className="muted">Sin letra.</span>}
                {song.notes && (
                  <div style={{ marginTop: 14, padding: 10, border: '1px dashed var(--line-2)', borderRadius: 0 }}>
                    <div className="sec">Notas privadas (no se proyectan)</div>
                    {song.notes}
                  </div>
                )}
              </div>
            </div>
          ) : (
            <div className="detail">
              <div className="panel-head"><h2>Canción seleccionada</h2></div>
              <div className="empty">Haz clic en una canción de la lista para ver aquí su letra y sus botones.<br />Con doble clic se añade directamente al servicio.</div>
            </div>
          )}
        </Panel>
      </Group>
      {editor && (
        <SongDialog
          song={editor === 'new' ? null : editor}
          onClose={() => setEditor(null)}
          onSaved={(s) => {
            setEditor(null)
            setSelId(s.id)
            bumpSongs()
          }}
        />
      )}
    </>
  )
}
