/** Plantillas de texto: lista compartida (editor de canciones, diapositivas de texto, ventana Plantillas). */
import { useEffect, useState } from 'react'
import type { TemplateConfig, TextTemplate } from '@shared/types'
import { api } from '../api'
import { emit, listen } from '../utils/events'

export function useTemplates(): TextTemplate[] {
  const [items, setItems] = useState<TextTemplate[]>([])
  useEffect(() => {
    const reload = (): void => void api('templates:list').then(setItems).catch(() => setItems([]))
    reload()
    return listen('templates-changed', reload)
  }, [])
  return items
}

export const templatesChanged = (): void => emit('templates-changed')

export const DEFAULT_TEMPLATE: TemplateConfig = { font: 'Tahoma', variant: 'sombra', max: 110, pos: 'center', color: '#ffffff', upper: false }

export const VARIANT_LABEL: Record<TemplateConfig['variant'], string> = { sombra: 'Con sombra', contorno: 'Con contorno', limpio: 'Limpio', franja: 'Con franja' }

/** Qué elemento de texto se está editando (null = cerrado; {} = nuevo). */
let textTarget: { itemId?: string; title?: string; text?: string; templateId?: string | null } | null = null
const subs = new Set<() => void>()
export function openTextSlide(t: NonNullable<typeof textTarget> = {}): void {
  textTarget = t
  subs.forEach((f) => f())
}
export function closeTextSlide(): void {
  textTarget = null
  subs.forEach((f) => f())
}
export function useTextSlideTarget(): typeof textTarget {
  const [, bump] = useState(0)
  useEffect(() => {
    const f = (): void => bump((n) => n + 1)
    subs.add(f)
    return () => void subs.delete(f)
  }, [])
  return textTarget
}
