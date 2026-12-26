import { useState } from 'react'
import { AlertTriangle, ShieldCheck, X } from 'lucide-react'
import { alertHideKey, checkItemKey } from '@shared/check'
import { useApp } from '../state/AppState'
import { dismissAlert, hideStartupNotice, useCheck } from '../state/check'

/**
 * Avisos discretos en el lateral derecho de la ventana principal (nunca en la proyección):
 * temperatura o uso alto mantenido, tirones… y el resumen de la comprobación del arranque.
 * Un aviso cerrado no vuelve hasta pasados unos minutos (Ajustes → Comprobación); si el problema se va, desaparece solo.
 */
export function SideAlerts(): JSX.Element | null {
  const { settings, setDialog, updateSettings } = useApp()
  const { monitor, dismissed, startupNotice, report } = useCheck()
  const [open, setOpen] = useState<string | null>(null)
  const repeat = (settings?.check.repeatMin ?? 10) * 60_000
  const now = Date.now()
  const hidden = new Set(settings?.check.hidden ?? [])
  const alerts = (monitor?.alerts ?? []).filter((a) => !hidden.has(alertHideKey(a.key)) && (!dismissed[a.key] || now - dismissed[a.key] > repeat))
  const shown = report?.items.filter((i) => !hidden.has(checkItemKey(i))) ?? []
  const errors = shown.filter((i) => i.level === 'error').length
  const warnings = shown.filter((i) => i.level === 'warning').length
  const hideForever = (key: string): void => void updateSettings({ check: { hidden: [...(settings?.check.hidden ?? []), key] } })
  if (!alerts.length && !(startupNotice && (errors || warnings))) return null
  return (
    <div className="side-alerts" role="status" aria-live="polite">
      {startupNotice && (errors || warnings) > 0 && (
        <div className={'sa' + (errors ? ' bad' : '')}>
          <ShieldCheck size={16} />
          <div className="sa-body">
            <b>GOD'S FAM CHECK</b>
            <span>{errors ? `${errors} ${errors === 1 ? 'error' : 'errores'}` : ''}{errors && warnings ? ' y ' : ''}{warnings ? `${warnings} ${warnings === 1 ? 'advertencia' : 'advertencias'}` : ''} antes del culto.</span>
            <button className="link" onClick={() => setDialog('check')}>Ver informe</button>
          </div>
          <button className="icon sa-x" onClick={hideStartupNotice} title="Cerrar"><X size={13} /></button>
        </div>
      )}
      {alerts.map((a) => (
        <div key={a.key} className="sa warn">
          <AlertTriangle size={16} />
          <div className="sa-body">
            <b>{a.title}</b>
            {open === a.key ? (
              <>
                <span>{a.detail}</span>
                <span><b>Qué hacer:</b> {a.fix}</span>
              </>
            ) : null}
            <span className="sa-links">
              <button className="link" onClick={() => setOpen(open === a.key ? null : a.key)}>{open === a.key ? 'Menos' : 'Detalles'}</button>
              <button className="link" onClick={() => hideForever(alertHideKey(a.key))} title="Se puede volver a activar en la ventana de Check">No volver a avisar</button>
            </span>
          </div>
          <button className="icon sa-x" onClick={() => dismissAlert(a.key)} title="Cerrar (volverá a avisar más tarde si sigue pasando)"><X size={13} /></button>
        </div>
      ))}
    </div>
  )
}
