import type { ReactNode } from 'react'

export function ComingSoon(props: { title: string; phase: string; children?: ReactNode }): JSX.Element {
  return (
    <div className="empty">
      <span className="phase-pill" title={props.phase}>Llegará pronto</span>
      <h4>{props.title}</h4>
      <div style={{ maxWidth: 520 }}>{props.children}</div>
    </div>
  )
}
