import { useMemo, useState } from 'react'
import { Plus, Trash2 } from 'lucide-react'
import { applyTemplate, textPresentation, lookOf } from '@shared/slides'
import type { TemplateConfig, TextTemplate } from '@shared/types'
import { api } from '../../api'
import { Dialog } from '../../components/Dialog'
import { SlideView } from '../../components/SlideView'
import { useApp } from '../../state/AppState'
import { useProjection } from '../../state/projection'
import { DEFAULT_TEMPLATE, VARIANT_LABEL, templatesChanged, useTemplates } from '../../state/templates'
import { FONTS } from '../settings/SettingsDialog'
import './templates.css'

type Draft = TemplateConfig & { name: string; id?: string }
const SAMPLE = 'Cuán grande es Él\ncuán grande es Él'

/** Editor de una plantilla (también lo usa nada más: la ventana Plantillas). */
export function TemplateFields({ d, set }: { d: TemplateConfig; set: (p: Partial<TemplateConfig>) => void }): JSX.Element {
  return (
    <div className="tp-fields">
      <label className="al-l" htmlFor="tp-font">Letra</label>
      <select id="tp-font" value={d.font} onChange={(e) => set({ font: e.target.value })} style={{ fontFamily: d.font }}>
        {FONTS.map((f) => <option key={f} value={f} style={{ fontFamily: f }}>{f}</option>)}
      </select>
      <span className="al-l">Aspecto</span>
      <div className="seg">
        {(Object.keys(VARIANT_LABEL) as TemplateConfig['variant'][]).map((v) => (
          <button key={v} className={d.variant === v ? 'on' : ''} onClick={() => set({ variant: v })}>{VARIANT_LABEL[v]}</button>
        ))}
      </div>
      <label className="al-l" htmlFor="tp-max">Tamaño máximo</label>
      <span className="row">
        <input id="tp-max" type="range" min={60} max={200} step={5} value={d.max} onChange={(e) => set({ max: Number(e.target.value) })} />
        <span className="muted">{d.max}</span>
      </span>
      <span className="al-l">Posición</span>
      <div className="seg">
        {(['top', 'center', 'bottom'] as const).map((p) => (
          <button key={p} className={d.pos === p ? 'on' : ''} onClick={() => set({ pos: p })}>{p === 'top' ? 'Arriba' : p === 'center' ? 'Centro' : 'Abajo'}</button>
        ))}
      </div>
      <label className="al-l" htmlFor="tp-color">Color de la letra</label>
      <span className="row">
        <input id="tp-color" type="color" value={d.color} onChange={(e) => set({ color: e.target.value })} />
        {['#ffffff', '#ffe08a', '#bfe3ff', '#16181c'].map((c) => (
          <button key={c} className={'tp-sw' + (d.color.toLowerCase() === c ? ' on' : '')} style={{ background: c }} title={c} onClick={() => set({ color: c })} />
        ))}
      </span>
      <span />
      <label className="row chk"><input type="checkbox" checked={d.upper} onChange={(e) => set({ upper: e.target.checked })} /> Todo en mayúsculas</label>
    </div>
  )
}

/** Vista previa de una plantilla con el fondo de canciones actual. */
export function TemplatePreview({ t, text = SAMPLE }: { t: TemplateConfig; text?: string }): JSX.Element {
  const { settings } = useApp()
  const { backgrounds } = useProjection()
  const p = useMemo(() => applyTemplate(textPresentation('tp-preview', 'Vista previa', text, t.font, lookOf(settings?.projection)), t), [t, text, settings?.projection])
  return (
    <div className="tp-screen">
      <SlideView presentation={p} index={0} backgrounds={backgrounds} />
    </div>
  )
}

/** Configuración → Plantillas: crear, editar y quitar plantillas de texto (para canciones y diapositivas de texto). */
export function TemplatesDialog(): JSX.Element {
  const { setDialog, run } = useApp()
  const list = useTemplates()
  const [d, setD] = useState<Draft>({ ...DEFAULT_TEMPLATE, name: '' })
  const set = (p: Partial<Draft>): void => setD((x) => ({ ...x, ...p }))
  const pick = (t: TextTemplate): void => {
    const { createdAt: _c, ...rest } = t
    setD(rest)
  }
  const save = (): void => {
    if (!d.name.trim()) return
    void run(async () => {
      const { id, ...input } = d
      pick(await api('templates:save', input, id))
      templatesChanged()
    }, 'Plantilla guardada')
  }
  const remove = (): void => {
    if (!d.id || !confirm(`¿Quitar la plantilla «${d.name}»?\nLas canciones que la usaban vuelven a la plantilla general.`)) return
    const id = d.id
    void run(async () => {
      await api('templates:remove', id)
      setD({ ...DEFAULT_TEMPLATE, name: '' })
      templatesChanged()
    }, 'Plantilla quitada')
  }
  return (
    <Dialog
      title="Plantillas de texto"
      wide
      onClose={() => setDialog(null)}
      footer={
        <>
          {d.id && <button className="danger" onClick={remove}><Trash2 size={14} /> Quitar</button>}
          <span className="spacer" />
          <button onClick={() => setDialog(null)}>Cerrar</button>
          <button className="primary" disabled={!d.name.trim()} onClick={save}>{d.id ? 'Guardar cambios' : 'Crear plantilla'}</button>
        </>
      }
    >
      <div className="tp">
        <div className="tp-list">
          <button className={'tp-row' + (!d.id ? ' sel' : '')} onClick={() => setD({ ...DEFAULT_TEMPLATE, name: '' })}><Plus size={14} /> Nueva plantilla</button>
          {list.map((t) => (
            <button key={t.id} className={'tp-row' + (d.id === t.id ? ' sel' : '')} onClick={() => pick(t)}>
              <span className="tp-aa" style={{ fontFamily: t.font, color: t.color === '#ffffff' ? undefined : t.color }}>Aa</span>
              <span className="tp-nm">{t.name}<small>{t.font} · {VARIANT_LABEL[t.variant]}</small></span>
            </button>
          ))}
          <p className="muted tp-help">Elige la plantilla en el editor de cada canción o diapositiva de texto. Sin plantilla se usa el aspecto general de Ajustes.</p>
        </div>
        <div className="tp-ed">
          <div className="field">
            <label htmlFor="tp-name">Nombre</label>
            <input id="tp-name" maxLength={200} value={d.name} placeholder="Ej.: Himnos, Anuncios, Jóvenes" onChange={(e) => set({ name: e.target.value })} autoFocus />
          </div>
          <TemplateFields d={d} set={set} />
        </div>
        <div className="tp-prev">
          <TemplatePreview t={d} />
          <span className="muted">Así se verá en la pantalla.</span>
        </div>
      </div>
    </Dialog>
  )
}
