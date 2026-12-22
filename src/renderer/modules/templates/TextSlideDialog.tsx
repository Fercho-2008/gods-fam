import { useMemo, useState } from 'react'
import { textPresentation, applyTemplate, lookOf } from '@shared/slides'
import { api } from '../../api'
import { Dialog } from '../../components/Dialog'
import { SlideView } from '../../components/SlideView'
import { useApp } from '../../state/AppState'
import { projection, useProjection } from '../../state/projection'
import { closeTextSlide, useTemplates, useTextSlideTarget } from '../../state/templates'
import './templates.css'

/**
 * Diapositiva de texto (Insertar → Diapositiva de texto…): anuncios, una frase, un lema…
 * Cada bloque separado por una línea en blanco es una diapositiva. Se añade al servicio o se proyecta al momento.
 */
export function TextSlideDialog(): JSX.Element | null {
  const target = useTextSlideTarget()
  if (!target) return null
  return <TextSlideEditor key={target.itemId ?? 'nuevo'} target={target} />
}

function TextSlideEditor({ target }: { target: NonNullable<ReturnType<typeof useTextSlideTarget>> }): JSX.Element {
  const { service, setService, run, settings, selectItem } = useApp()
  const { backgrounds } = useProjection()
  const templates = useTemplates()
  const [title, setTitle] = useState(target.title ?? '')
  const [text, setText] = useState(target.text ?? '')
  const [tpl, setTpl] = useState<string | null>(target.templateId ?? null)
  const [cur, setCur] = useState(0)
  const name = title.trim() || text.trim().split('\n')[0]?.slice(0, 60) || 'Texto'
  const p = useMemo(
    () => applyTemplate(textPresentation('text:edit', name, text, settings?.projection.songFont ?? 'Tahoma', lookOf(settings?.projection)), templates.find((t) => t.id === tpl)),
    [name, text, tpl, templates, settings?.projection]
  )
  const idx = Math.min(cur, p.slides.length - 1)
  const data = { text, templateId: tpl }

  const save = (): void => {
    if (!service || !text.trim()) return
    void run(async () => {
      const s = target.itemId
        ? await api('services:updateItem', target.itemId, { title: name, data })
        : await api('services:addItem', service.id, { kind: 'text', title: name, data })
      setService(s)
      const id = target.itemId ?? s.items[s.items.length - 1]?.id ?? null
      selectItem(id)
      closeTextSlide()
    }, target.itemId ? 'Diapositiva de texto guardada' : `Añadido al servicio: ${name}`)
  }
  const showNow = (): void => {
    if (!text.trim()) return
    projection.showNow({ ...p, key: `text:now:${Date.now()}` })
    closeTextSlide()
  }

  return (
    <Dialog
      title={target.itemId ? 'Editar diapositiva de texto' : 'Diapositiva de texto'}
      wide
      onClose={closeTextSlide}
      footer={
        <>
          <span className="muted" style={{ fontSize: 12 }}>{p.slides.length === 1 ? '1 diapositiva' : `${p.slides.length} diapositivas`}</span>
          <span className="spacer" />
          <button onClick={closeTextSlide}>Cancelar</button>
          {!target.itemId && <button className="go-live" disabled={!text.trim()} onClick={showNow}>Proyectar ahora</button>}
          <button className="primary" disabled={!text.trim() || !service} onClick={save}>{target.itemId ? 'Guardar' : 'Añadir al servicio'}</button>
        </>
      }
    >
      <div className="ts">
        <div className="ts-ed">
          <div className="field">
            <label htmlFor="ts-title">Título (para el servicio)</label>
            <input id="ts-title" maxLength={300} value={title} placeholder={name} onChange={(e) => setTitle(e.target.value)} />
          </div>
          <div className="field ts-grow">
            <label htmlFor="ts-text">Texto</label>
            <textarea id="ts-text" autoFocus value={text} placeholder={'Bienvenidos a la Iglesia Maranatha\n\nEl miércoles a las 19:00, oración'} onChange={(e) => setText(e.target.value)} />
            <span className="muted" style={{ fontSize: 12 }}>Deja una línea en blanco para pasar a la diapositiva siguiente.</span>
          </div>
          <div className="field">
            <label htmlFor="ts-tpl">Plantilla</label>
            <select id="ts-tpl" value={tpl ?? ''} onChange={(e) => setTpl(e.target.value || null)}>
              <option value="">General (Ajustes)</option>
              {templates.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
          </div>
        </div>
        <div className="ts-prev">
          <div className="tp-screen">
            <SlideView presentation={p} index={idx} backgrounds={backgrounds} />
          </div>
          {p.slides.length > 1 && (
            <div className="ts-pages">
              {p.slides.map((s, i) => (
                <button key={s.id} className={i === idx ? 'on' : ''} onClick={() => setCur(i)}>{i + 1}</button>
              ))}
            </div>
          )}
        </div>
      </div>
    </Dialog>
  )
}
