import { lazy, Suspense, useState } from 'react'
import { ListPlus, MonitorPlay, Plus } from 'lucide-react'
import { timerPresentation } from '@shared/slides'
import { timerSubtitle } from '@shared/timer'
import type { Timer } from '@shared/types'
import { api } from '../../api'
import { TimerView } from '../../components/TimerView'
import { useApp } from '../../state/AppState'
import { projection } from '../../state/projection'
import { timersChanged, useTimers } from '../../state/timers'
import { ContextMenu } from '../media/MediaTile'
// se carga la primera vez que se abre (menos memoria al arrancar)
const TimerEditor = lazy(() => import('./TimerEditor').then((m) => ({ default: m.TimerEditor })))
import { serviceDrag } from '../../utils/serviceDrag'

/**
 * Temporizadores (lateral de Medios): cuentas atrás, cronómetros y relojes.
 * Botón «+» = nuevo · clic = Preparado · doble clic = proyectar · clic derecho = editar, duplicar, añadir al servicio, quitar.
 */
export function TimersLibrary(): JSX.Element {
  const { run, notify, service, setService, selectItem } = useApp()
  const timers = useTimers()
  const [sel, setSel] = useState<Timer | null>(null)
  const [editor, setEditor] = useState<{ timer?: Timer } | null>(null)
  const [ctx, setCtx] = useState<{ t: Timer; x: number; y: number } | null>(null)

  const prepare = (t: Timer): void => {
    setSel(t)
    selectItem(null)
    projection.setPreview(timerPresentation(t))
  }
  const showNow = (t: Timer): void => {
    selectItem(null)
    projection.showNow(timerPresentation(t))
  }
  const addToService = (t: Timer): void => {
    if (!service) return
    void run(async () => {
      setService(await api('services:addItem', service.id, { kind: 'timer', refId: t.id, title: t.name }))
      notify(`Añadido al servicio: ${t.name}`)
    })
  }
  const duplicate = (t: Timer): void =>
    void run(async () => {
      const { id: _i, createdAt: _c, ...input } = t
      setSel(await api('timers:save', { ...input, name: `${t.name} (copia)` }))
      timersChanged()
    }, 'Temporizador duplicado')
  const remove = (t: Timer): void => {
    if (!confirm(`¿Quitar el temporizador «${t.name}»?`)) return
    void run(async () => {
      await api('timers:remove', t.id)
      setSel(null)
      timersChanged()
    }, 'Temporizador quitado')
  }
  /** Si estaba en Preparado o en directo, se ve con los ajustes nuevos (en directo sigue contando). */
  const refresh = (t: Timer): void => {
    const p = projection.get()
    if (p.preview?.key === `timer:${t.id}`) projection.setPreview(timerPresentation(t), p.previewItemId)
    if (p.live?.key === `timer:${t.id}`) projection.replaceLive(timerPresentation(t))
  }

  return (
    <>
      <div className="lib-tools">
        <button className="primary" onClick={() => setEditor({})} title="Crear un temporizador nuevo"><Plus size={15} /> Nuevo temporizador…</button>
        <span className="tool-sep" />
        <button disabled={!sel || !service} onClick={() => sel && addToService(sel)}><ListPlus size={15} /> Añadir al servicio</button>
        <button className="go-live" disabled={!sel} onClick={() => sel && showNow(sel)} title="Lo pone en pantalla ahora (también con doble clic)"><MonitorPlay size={15} /> Proyectar ahora</button>
        <span className="spacer" />
        <span className="muted" style={{ fontSize: 12 }}>{timers.length === 1 ? '1 temporizador' : `${timers.length} temporizadores`}</span>
      </div>
      <div className="panel-body" style={{ flex: 1, minHeight: 0 }}>
        <div className="mgrid v-medium">
          {timers.map((t) => (
            <div
              key={t.id}
              role="button"
              tabIndex={0}
              className={'bgtile big tm-tile' + (sel?.id === t.id ? ' sel' : '')}
              onClick={() => prepare(t)}
              onDoubleClick={() => showNow(t)}
              {...serviceDrag(() => ({ kind: 'timer', refId: t.id, title: t.name }))}
              onKeyDown={(e) => e.key === 'Enter' && showNow(t)}
              onContextMenu={(e) => {
                e.preventDefault()
                setSel(t)
                setCtx({ t, x: e.clientX, y: e.clientY })
              }}
              title={`${timerSubtitle(t)}\nClic: a Preparado · Doble clic: proyectar ahora · Clic derecho: más opciones`}
            >
              <span className="mthumb tm-thumb">
                <TimerView cfg={{ ...t, title: '' }} run={null} still />
              </span>
              <span className="nm">{t.name}</span>
            </div>
          ))}
          <button className="bgtile big tm-add" onClick={() => setEditor({})} title="Crear un temporizador nuevo">
            <span className="mthumb"><Plus size={30} /></span>
            <span className="nm">Nuevo</span>
          </button>
        </div>
        {ctx && (
          <ContextMenu
            at={ctx}
            onClose={() => setCtx(null)}
            items={[
              { label: 'Editar…', onClick: () => setEditor({ timer: ctx.t }) },
              { label: 'Duplicar', onClick: () => duplicate(ctx.t) },
              { label: 'Añadir al servicio', onClick: () => addToService(ctx.t) },
              { label: 'Proyectar ahora', onClick: () => showNow(ctx.t) },
              { label: 'Quitar', onClick: () => remove(ctx.t) }
            ]}
          />
        )}
      </div>
      <Suspense fallback={null}>
      {editor && (
        <TimerEditor
          timer={editor.timer}
          onClose={() => setEditor(null)}
          onSaved={(t) => {
            setSel(t)
            refresh(t)
          }}
        />
      )}
      </Suspense>
    </>
  )
}
