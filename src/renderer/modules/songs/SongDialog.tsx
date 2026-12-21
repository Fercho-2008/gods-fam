import { useState } from 'react'
import type { Song } from '@shared/types'
import { api } from '../../api'
import { Dialog } from '../../components/Dialog'
import { useApp } from '../../state/AppState'

/**
 * Editor básico de canciones (Fase 1). El editor completo de estrofas, orden y
 * diapositivas llega en la Fase 2.
 */
export function SongDialog(props: { song: Song | null; onClose: () => void; onSaved: (s: Song) => void }): JSX.Element {
  const { run } = useApp()
  const s = props.song
  const [title, setTitle] = useState(s?.title ?? '')
  const [author, setAuthor] = useState(s?.author ?? '')
  const [copyright, setCopyright] = useState(s?.copyright ?? '')
  const [ccli, setCcli] = useState(s?.ccli ?? '')
  const [tags, setTags] = useState((s?.tags ?? []).join(', '))
  const [lyrics, setLyrics] = useState(s?.lyrics ?? '')
  const [notes, setNotes] = useState(s?.notes ?? '')
  const [busy, setBusy] = useState(false)

  const save = async (): Promise<void> => {
    setBusy(true)
    const input = {
      title,
      author: author.trim(),
      copyright: copyright.trim(),
      ccli: ccli.trim(),
      lyrics,
      notes,
      tags: tags.split(',').map((t) => t.trim()).filter(Boolean)
    }
    const saved = await run(() => (s ? api('songs:update', s.id, input) : api('songs:create', input)), s ? 'Canción guardada' : 'Canción creada')
    setBusy(false)
    if (saved) props.onSaved(saved)
  }

  return (
    <Dialog
      title={s ? 'Editar canción' : 'Nueva canción'}
      onClose={props.onClose}
      wide
      footer={
        <>
          <button onClick={props.onClose}>Cancelar</button>
          <button className="primary" disabled={busy || !title.trim()} onClick={() => void save()}>Guardar</button>
        </>
      }
    >
      <div className="grid2">
        <div className="field"><label>Título *</label><input autoFocus value={title} onChange={(e) => setTitle(e.target.value)} maxLength={200} /></div>
        <div className="field"><label>Autor</label><input value={author} onChange={(e) => setAuthor(e.target.value)} maxLength={200} /></div>
        <div className="field"><label>Copyright</label><input value={copyright} onChange={(e) => setCopyright(e.target.value)} maxLength={300} /></div>
        <div className="field"><label>CCLI</label><input value={ccli} onChange={(e) => setCcli(e.target.value)} maxLength={40} /></div>
      </div>
      <div className="field"><label>Etiquetas (separadas por comas)</label><input value={tags} onChange={(e) => setTags(e.target.value)} placeholder="adoración, navidad, santa cena" /></div>
      <div className="grid2" style={{ gridTemplateColumns: '2fr 1fr' }}>
        <div className="field">
          <label>Letra · línea en blanco = nueva diapositiva · [Coro], [Verso 1], [Puente] para marcar secciones</label>
          <textarea rows={16} value={lyrics} onChange={(e) => setLyrics(e.target.value)} spellCheck={false} />
        </div>
        <div className="field">
          <label>Notas privadas (nunca se proyectan)</label>
          <textarea rows={16} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Tonalidad, quién canta, indicaciones para músicos…" />
        </div>
      </div>
    </Dialog>
  )
}
