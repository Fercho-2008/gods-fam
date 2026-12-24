/**
 * Aura de activación: cuando el asistente despierta, la ventana se tiñe un instante con sus colores y una luz
 * recorre el borde (petición del usuario). Solo opacidad y desplazamiento (lo mueve la tarjeta gráfica), una vez por
 * activación, ~1,8 s; mientras escucha queda un brillo suave y fijo en los bordes. Nunca en la proyección ni en OBS.
 *
 * Fluidez: las piezas están SIEMPRE creadas (transparentes) mientras el asistente está encendido. Así la tarjeta
 * gráfica las tiene preparadas y la primera activación no da tirones; al despertar solo se animan.
 */
import { useEffect, useRef } from 'react'
import { ASSISTANTS, type AssistantId } from '@shared/sion/assistants'
import { useSion } from './store'

const AWAKE = new Set(['waking', 'listening'])
const EASE = 'cubic-bezier(0.3, 0.1, 0.2, 1)'
const MOVES: Record<string, Keyframe[]> = {
  t: [{ transform: 'translateX(-100%)' }, { transform: 'translateX(250%)' }],
  r: [{ transform: 'translateY(-100%)' }, { transform: 'translateY(250%)' }],
  b: [{ transform: 'translateX(250%) scaleX(-1)' }, { transform: 'translateX(-100%) scaleX(-1)' }],
  l: [{ transform: 'translateY(250%) scaleY(-1)' }, { transform: 'translateY(-100%) scaleY(-1)' }]
}

export function SionAura({ assistant, warm, flash, tint: strength = 1 }: { assistant: AssistantId; warm?: boolean; /** intensidad del tinte (ajuste sion.tint) */ tint?: number; /** cada cambio repite el destello (la esfera flotante lo pide al aparecer) */ flash?: number }): JSX.Element {
  const v = useSion()
  const prev = useRef(v.status)
  const box = useRef<HTMLDivElement>(null)
  const tint = useRef<HTMLElement>(null)
  const edges = useRef<Record<string, HTMLElement | null>>({})

  const play = (): void => {
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    box.current?.animate([{ opacity: 0 }, { opacity: 1, offset: 0.06 }, { opacity: 1, offset: 0.75 }, { opacity: 0 }], { duration: 2600, easing: 'ease-out' })
    tint.current?.animate([{ opacity: 0 }, { opacity: 1, offset: 0.08 }, { opacity: 1, offset: 0.35 }, { opacity: 0 }], { duration: 2600, easing: 'ease-out' })
    if (!reduced) for (const [k, el] of Object.entries(edges.current)) el?.animate(MOVES[k], { duration: 1500, easing: EASE })
  }
  useEffect(() => {
    const was = prev.current
    prev.current = v.status
    // despertar de verdad (desde la espera), no la reapertura tras una pregunta
    if (flash !== undefined) return // en la ventana flotante el destello lo marca «flash» (cuando ya se ve)
    if (AWAKE.has(v.status) && (was === 'idle' || was === 'off' || was === 'error')) play()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [v.status])
  useEffect(() => {
    if (flash) play()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [flash])

  // ensayo invisible (1 % de opacidad): misma animación, para que la primera de verdad vaya fluida
  useEffect(() => {
    if (!warm) return
    box.current?.animate([{ opacity: 0 }, { opacity: 0.01 }, { opacity: 0 }], { duration: 600 })
    tint.current?.animate([{ opacity: 0 }, { opacity: 1 }, { opacity: 0 }], { duration: 600 })
    for (const [k, el] of Object.entries(edges.current)) el?.animate(MOVES[k], { duration: 600 })
  }, [warm])

  const a = ASSISTANTS[assistant]
  const rgb = (c: number[]): string => `${c[0]}, ${c[1]}, ${c[2]}`
  const style = { '--au-a': rgb(a.colors[0]), '--au-b': rgb(a.colors[1]), '--au-k': String(strength) } as React.CSSProperties
  return (
    <>
      <div className={'sion-aura-hold' + (AWAKE.has(v.status) ? ' on' : '')} style={style} aria-hidden="true" />
      <div ref={box} className="sion-aura" style={style} aria-hidden="true">
        <i ref={tint} className="sion-aura-tint" />
        {/* cuatro estelas de luz que recorren los bordes (solo se desplazan: no repintan la ventana) */}
        {(['t', 'r', 'b', 'l'] as const).map((k) => (
          <i key={k} className={'sion-aura-edge e-' + k}>
            <b ref={(el) => void (edges.current[k] = el)} />
          </i>
        ))}
      </div>
    </>
  )
}
