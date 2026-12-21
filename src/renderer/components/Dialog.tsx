import { useEffect, type ReactNode } from 'react'
import { X } from 'lucide-react'

export function Dialog(props: {
  title: string
  onClose: () => void
  children: ReactNode
  footer?: ReactNode
  wide?: boolean
  className?: string
}): JSX.Element {
  useEffect(() => {
    const k = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') props.onClose()
    }
    window.addEventListener('keydown', k)
    return () => window.removeEventListener('keydown', k)
  }, [props])
  return (
    <div className="overlay" data-modal-open onMouseDown={(e) => e.target === e.currentTarget && props.onClose()}>
      <div className={'dialog' + (props.wide ? ' wide' : '') + (props.className ? ' ' + props.className : '')} role="dialog" aria-modal="true" aria-label={props.title}>
        <div className="dialog-head">
          <h3>{props.title}</h3>
          <button className="ghost icon" onClick={props.onClose} aria-label="Cerrar">
            <X size={16} />
          </button>
        </div>
        <div className="dialog-body">{props.children}</div>
        {props.footer && <div className="dialog-foot">{props.footer}</div>}
      </div>
    </div>
  )
}
