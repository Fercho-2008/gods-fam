/**
 * Aura de activación: cuando el asistente despierta, la ventana se tiñe un instante con sus colores y una línea de luz
 * recorre el borde (petición del usuario). Solo CSS (opacidad + un degradado que gira), una vez por activación,
 * ~1,8 s; mientras escucha queda un brillo suave y fijo en los bordes. Nunca en la proyección ni en OBS.
 */
import { useEffect, useRef, useState } from 'react'
import { ASSISTANTS, type AssistantId } from '@shared/sion/assistants'
import { useSion } from './store'

const AWAKE = new Set(['waking', 'listening'])

export function SionAura({ assistant }: { assistant: AssistantId }): JSX.Element | null {
  const v = useSion()
  const [burst, setBurst] = useState(0)
  const prev = useRef(v.status)
  useEffect(() => {
    const was = prev.current
    prev.current = v.status
    // despertar de verdad (desde la espera), no la reapertura tras una pregunta
    if (AWAKE.has(v.status) && (was === 'idle' || was === 'off' || was === 'error')) setBurst((n) => n + 1)
  }, [v.status])

  const a = ASSISTANTS[assistant]
  const rgb = (c: number[]): string => `${c[0]}, ${c[1]}, ${c[2]}`
  const style = { '--au-a': rgb(a.colors[0]), '--au-b': rgb(a.colors[1]) } as React.CSSProperties
  const listening = AWAKE.has(v.status)
  return (
    <>
      {listening && <div className="sion-aura-hold" style={style} aria-hidden="true" />}
      {burst > 0 && (
        <div key={burst} className="sion-aura" style={style} aria-hidden="true" onAnimationEnd={(e) => e.target === e.currentTarget && setBurst(0)}>
          <i className="sion-aura-tint" />
          <i className="sion-aura-ring" />
        </div>
      )}
    </>
  )
}
