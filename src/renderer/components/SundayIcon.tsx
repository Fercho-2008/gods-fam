import { useId } from 'react'

/** Icono de GOD'S FAM SUNDAY: un sol que sale sobre el horizonte (domingo por la mañana), en dorado. */
export function SundayIcon({ size = 24 }: { size?: number }): JSX.Element {
  const id = useId()
  const g = `gf-sun-${id.replace(/:/g, '')}`
  return (
    <svg className="sunday-icon" width={size} height={size} viewBox="0 0 24 24" fill="none" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <defs>
        <linearGradient id={g} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" stopColor="#ffe08a" />
          <stop offset="1" stopColor="#f08c1e" />
        </linearGradient>
      </defs>
      <path d="M6.2 16.5a5.8 5.8 0 0 1 11.6 0Z" fill={`url(#${g})`} />
      <g stroke={`url(#${g})`} strokeWidth="1.9">
        <path d="M12 3.6v2.6" />
        <path d="M5.3 6.6l1.8 1.8" />
        <path d="M18.7 6.6l-1.8 1.8" />
        <path d="M2.6 12.9h2.4" />
        <path d="M19 12.9h2.4" />
      </g>
      <path d="M2.5 19.6h19" stroke="currentColor" strokeWidth="1.9" />
      <path d="M7.5 22h9" stroke="currentColor" strokeWidth="1.6" opacity="0.55" />
    </svg>
  )
}
