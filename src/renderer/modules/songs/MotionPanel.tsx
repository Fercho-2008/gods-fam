/**
 * GOD'S FAM MOTION: panel del editor de canciones para elegir la animación de un fragmento.
 * Va junto a la vista previa (preferencia del usuario), que reproduce la animación al instante con el mismo motor
 * que la proyección. Nada se guarda en la canción hasta pulsar «Guardar» en el editor.
 */
import { Sparkles, X } from 'lucide-react'
import './motion-panel.css'
import { DIR_NAME, FX, LEVEL_INT, LEVEL_SPEED, MOTION_FX, type Level, type MotionFx, type MotionMark } from '@shared/motion'

/** Ajustes que usa cada efecto (solo se enseñan esos: panel sencillo para voluntarios). */
const USES_INT: MotionFx[] = ['shake', 'float', 'zoom', 'words', 'pulse', 'shine']
const DELAYS = [0, 500, 1000, 2000, 3000]

const short = (t: string, n = 38): string => {
  const one = t.replace(/\s+/g, ' ')
  return one.length > n ? one.slice(0, n - 1) + '…' : one
}

export interface MotionDraft {
  slide: number
  mark: MotionMark
  /** la marca que se está cambiando (null = nueva) */
  editing: MotionMark | null
}

export function MotionPanel({
  draft,
  slideMarks,
  onChange,
  onSave,
  onRemove,
  onCancel,
  onEdit
}: {
  draft: MotionDraft | null
  /** animaciones ya puestas en esta diapositiva */
  slideMarks: MotionMark[]
  onChange(m: MotionMark): void
  onSave(): void
  onRemove(m: MotionMark): void
  onCancel(): void
  onEdit(m: MotionMark): void
}): JSX.Element {
  const m = draft?.mark
  const set = (p: Partial<MotionMark>): void => {
    if (m) onChange({ ...m, ...p })
  }
  const pickFx = (fx: MotionFx): void => {
    if (!m) return
    const info = FX[fx]
    onChange({ ...m, fx, dir: info.dirs ? (m.dir && info.dirs.includes(m.dir) ? m.dir : info.dirs[0]) : undefined, by: info.by ? m.by ?? 'char' : undefined })
  }
  const seg = <T extends string | number>(label: string, value: T | undefined, opts: [T, string][], onPick: (v: T) => void, cls: string): JSX.Element => (
    <div className={'mp-row ' + cls}>
      <span className="mp-label">{label}</span>
      <div className="mp-seg" role="radiogroup" aria-label={label}>
        {opts.map(([v, name]) => (
          <button key={String(v)} role="radio" aria-checked={value === v} className={value === v ? 'on' : ''} onClick={() => onPick(v)}>
            {name}
          </button>
        ))}
      </div>
    </div>
  )

  return (
    <div className="mp" role="region" aria-label="Animar texto">
      <div className="mp-head">
        <Sparkles size={15} />
        <b>{m ? <>Animar «{short(m.text)}»</> : 'Animaciones de esta diapositiva'}</b>
        <button className="ghost icon" title="Cerrar" onClick={onCancel}><X size={15} /></button>
      </div>

      {m && (
        <>
          <div className="mp-fx" role="radiogroup" aria-label="Animación">
            {MOTION_FX.map((fx) => (
              <button key={fx} role="radio" aria-checked={m.fx === fx} className={'mp-fx-' + fx + (m.fx === fx ? ' on' : '')} title={FX[fx].desc} onClick={() => pickFx(fx)}>
                {FX[fx].name}
              </button>
            ))}
          </div>
          <div className="mp-desc muted">{FX[m.fx].desc}{FX[m.fx].repeat ? ' Se mueve unas veces y queda quieto.' : ''}</div>
          <div className="mp-params">
          {seg<Level>('Velocidad', m.speed, [[1, LEVEL_SPEED[1]], [2, LEVEL_SPEED[2]], [3, LEVEL_SPEED[3]]], (v) => set({ speed: v }), 'mp-speed')}
          {USES_INT.includes(m.fx) && seg<Level>('Intensidad', m.int, [[1, LEVEL_INT[1]], [2, LEVEL_INT[2]], [3, LEVEL_INT[3]]], (v) => set({ int: v }), 'mp-int')}
          {FX[m.fx].dirs && seg('Dirección', m.dir, FX[m.fx].dirs!.map((d) => [d, DIR_NAME[d]] as [typeof d, string]), (v) => set({ dir: v }), 'mp-dir')}
          {FX[m.fx].by && seg('Aparece', m.by ?? 'char', [['char', 'Letra a letra'], ['word', 'Palabra a palabra']], (v) => set({ by: v }), 'mp-by')}
          {seg('Espera antes', m.delay, DELAYS.map((d) => [d, d ? `${d / 1000} s`.replace('.', ',') : 'Nada'] as [number, string]), (v) => set({ delay: v }), 'mp-delay')}
          </div>
          <div className="mp-actions">
            {draft?.editing && <button className="mp-remove" onClick={() => onRemove(draft.editing!)}>Quitar animación</button>}
            <span style={{ flex: 1 }} />
            <button onClick={onCancel}>Cancelar</button>
            <button className="primary mp-save" onClick={onSave}>{draft?.editing ? 'Aplicar cambios' : 'Aplicar animación'}</button>
          </div>
        </>
      )}

      {slideMarks.length > 0 && (
        <div className="mp-list">
          <span className="muted">{m ? 'También en esta diapositiva:' : 'Pulsa una para cambiarla:'}</span>
          {slideMarks.map((x) => (
            <span key={x.start} className={'mp-chip' + (draft?.editing?.start === x.start ? ' on' : '')}>
              <button onClick={() => onEdit(x)} title="Cambiar esta animación">«{short(x.text, 22)}» · {FX[x.fx].name}</button>
              <button className="mp-chip-x" title="Quitar esta animación" onClick={() => onRemove(x)}><X size={12} /></button>
            </span>
          ))}
        </div>
      )}
      {!m && !slideMarks.length && <div className="muted">Esta diapositiva no tiene animaciones.</div>}
      <div className="mp-note muted">Se guarda con la canción al pulsar «Guardar».</div>
    </div>
  )
}
