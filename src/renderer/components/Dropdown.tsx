import { useEffect, useRef } from 'react'

export type MenuEntry =
  | { sep: true }
  | { label: string; action?: () => void; shortcut?: string; disabled?: boolean; phase?: string; icon?: JSX.Element }

/** Menú desplegable posicionado bajo un elemento ancla. */
export function Dropdown(props: { anchor: DOMRect; items: MenuEntry[]; onClose: () => void }): JSX.Element {
  const ref = useRef<HTMLDivElement>(null)
  useEffect(() => {
    const down = (e: MouseEvent): void => {
      if (ref.current && !ref.current.contains(e.target as Node)) props.onClose()
    }
    const key = (e: KeyboardEvent): void => {
      if (e.key === 'Escape') props.onClose()
    }
    window.addEventListener('mousedown', down)
    window.addEventListener('keydown', key)
    window.addEventListener('blur', props.onClose)
    return () => {
      window.removeEventListener('mousedown', down)
      window.removeEventListener('keydown', key)
      window.removeEventListener('blur', props.onClose)
    }
  }, [props])
  return (
    <div ref={ref} className="dropdown" role="menu" style={{ left: props.anchor.left, top: props.anchor.bottom + 2 }}>
      {props.items.map((it, i) =>
        'sep' in it ? (
          <hr key={i} />
        ) : (
          <button
            key={i}
            role="menuitem"
            className="item"
            disabled={it.disabled || !it.action}
            title={it.phase ? `Disponible en ${it.phase}` : undefined}
            onClick={() => {
              props.onClose()
              it.action?.()
            }}
          >
            {it.icon}
            {it.label}
            {it.phase ? <span className="tag">{it.phase}</span> : it.shortcut && <span className="k">{it.shortcut}</span>}
          </button>
        )
      )}
    </div>
  )
}
