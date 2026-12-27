/**
 * Carpetas de las bibliotecas (Fondos, Imágenes, Vídeos, Fuentes y Temporizadores), con carpetas dentro de carpetas.
 * Lo comparten todas: abrir, volver por la ruta de arriba, crear, renombrar, borrar (lo de dentro sube un nivel),
 * mover cosas y carpetas (arrastrando o con «Mover a…») y ordenar.
 */
import { type DragEvent, useEffect, useRef, useState } from 'react'
import { ChevronRight, Folder, Home } from 'lucide-react'
import type { FolderLib, FolderPlace, MediaFolder } from '@shared/types'
import { api } from '../api'
import { useApp } from '../state/AppState'
import { emit, listen } from '../utils/events'
import { ContextMenu, type MenuItem } from '../modules/media/MediaTile'

/** Arrastrar una cosa de la biblioteca encima de una carpeta (tipo propio: no se confunde con los del explorador). */
export const ITEM_DRAG = 'application/x-godsfam-media'
const FOLDER_DRAG = 'application/x-godsfam-folder'

export const foldersChanged = (): void => emit('folders-changed')

export function useFolderList(place: FolderPlace): MediaFolder[] {
  const [folders, setFolders] = useState<MediaFolder[]>([])
  useEffect(() => {
    const reload = (): void => void api('media:folders', place).then(setFolders).catch(() => setFolders([]))
    reload()
    const a = listen('media-changed', reload)
    const b = listen('folders-changed', reload)
    return () => {
      a()
      b()
    }
  }, [place])
  return folders
}

export interface FolderNav {
  folders: MediaFolder[]
  /** Carpeta abierta (null = arriba del todo). */
  current: string | null
  open(id: string | null): void
  /** Ruta desde arriba hasta la abierta. */
  path: MediaFolder[]
  /** Carpetas que se ven aquí (las de dentro de la abierta). */
  children: MediaFolder[]
  /** ¿Se ve aquí algo que está en esta carpeta? (las de carpetas que ya no existen, arriba). */
  isHere(folder: string | null | undefined): boolean
  renaming: string | null
  setRenaming(id: string | null): void
  create(moveIds?: string[]): void
  rename(f: MediaFolder, name: string): void
  remove(f: MediaFolder, inside: number): void
  moveItems(ids: string[], to: string | null): void
  moveFolder(id: string, to: string | null): void
  dropOn: string | null
  dropProps(to: string | null, key: string): { onDragOver(e: DragEvent): void; onDragLeave(e: DragEvent): void; onDrop(e: DragEvent): void }
  /** Lista de «Mover a…» para el menú (con sangría según lo dentro que está cada carpeta). */
  moveMenu(from: string | null, pick: (to: string | null) => void, skip?: string): MenuItem[]
}

export function useFolderNav(place: FolderPlace, lib: FolderLib, onChanged: () => void): FolderNav {
  const { run } = useApp()
  const folders = useFolderList(place)
  const [current, setCurrent] = useState<string | null>(null)
  const [renaming, setRenaming] = useState<string | null>(null)
  const [dropOn, setDropOn] = useState<string | null>(null)
  const known = new Set(folders.map((f) => f.id))
  useEffect(() => {
    if (current && folders.length && !known.has(current)) setCurrent(null)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [folders, current])
  const byId = new Map(folders.map((f) => [f.id, f]))
  const path: MediaFolder[] = []
  for (let f = current ? byId.get(current) : undefined; f && path.length < 50; f = f.parentId ? byId.get(f.parentId) : undefined) path.unshift(f)
  const parentOf = (f: MediaFolder): string | null => (f.parentId && known.has(f.parentId) ? f.parentId : null)
  const children = folders.filter((f) => parentOf(f) === current)
  const changed = (): void => {
    foldersChanged()
    onChanged()
  }
  const nameOf = (id: string | null): string => (id ? `«${byId.get(id)?.name ?? 'la carpeta'}»` : 'fuera de carpetas')
  const nav: FolderNav = {
    folders,
    current,
    open: setCurrent,
    path,
    children,
    isHere: (folder) => (current ? folder === current : !folder || !known.has(folder)),
    renaming,
    setRenaming,
    create: (moveIds = []) =>
      void run(async () => {
        const f = await api('media:folderSave', place, 'Carpeta nueva', undefined, current)
        if (moveIds.length) await api('media:move', moveIds, lib, f.id)
        changed()
        setRenaming('f:' + f.id)
      }),
    rename: (f, name) => {
      setRenaming(null)
      const n = name.trim()
      if (!n || n === f.name) return
      void run(async () => {
        await api('media:folderSave', place, n, f.id)
        changed()
      }, `Carpeta: ${n}`)
    },
    remove: (f, inside) => {
      const up = f.parentId && known.has(f.parentId) ? `«${byId.get(f.parentId)!.name}»` : 'fuera de carpetas'
      if (!confirm(`¿Borrar la carpeta «${f.name}»?${inside ? ` Lo que tiene dentro no se borra: pasa a ${up}.` : ''}`)) return
      void run(async () => {
        await api('media:folderRemove', f.id)
        if (current === f.id) setCurrent(parentOf(f))
        changed()
      }, `Carpeta borrada: ${f.name}`)
    },
    moveItems: (ids, to) =>
      void run(async () => {
        await api('media:move', ids, lib, to)
        changed()
      }, `Movido a ${nameOf(to)}`),
    moveFolder: (id, to) =>
      void run(async () => {
        await api('media:folderMove', id, to)
        changed()
      }, `Carpeta movida a ${nameOf(to)}`),
    dropOn,
    dropProps: (to, key) => ({
      onDragOver(e) {
        const t = e.dataTransfer.types
        if (!t.includes(ITEM_DRAG) && !t.includes(FOLDER_DRAG)) return
        e.preventDefault()
        e.stopPropagation()
        e.dataTransfer.dropEffect = 'move'
        setDropOn(key)
      },
      onDragLeave(e) {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setDropOn(null)
      },
      onDrop(e) {
        setDropOn(null)
        const item = e.dataTransfer.getData(ITEM_DRAG)
        const folder = e.dataTransfer.getData(FOLDER_DRAG)
        if (!item && !folder) return
        e.preventDefault()
        e.stopPropagation()
        if (item) nav.moveItems([item], to)
        else if (folder !== to) nav.moveFolder(folder, to)
      }
    }),
    moveMenu: (from, pick, skip) => {
      // árbol en orden, sin la carpeta que se mueve ni las suyas
      const out: MenuItem[] = []
      const walk = (parent: string | null, depth: number): void => {
        for (const f of folders.filter((x) => parentOf(x) === parent)) {
          if (f.id === skip) continue
          if (f.id !== from) out.push({ label: '\u2003'.repeat(depth) + f.name, onClick: () => pick(f.id) })
          walk(f.id, depth + 1)
        }
      }
      if (from) out.push({ label: 'Fuera de carpetas', onClick: () => pick(null) })
      walk(null, 0)
      return out
    }
  }
  return nav
}

/** Ruta de arriba: «Vídeos › Bodas › 2026». Cada trozo abre esa carpeta y admite soltar cosas encima. */
export function FolderBar({ nav, root }: { nav: FolderNav; root: string }): JSX.Element | null {
  if (!nav.current) return null
  return (
    // soltar en la barra (fuera de los nombres) = fuera de carpetas; en un nombre = a esa carpeta
    <div className={'mf-bar' + (nav.dropOn === 'root' ? ' drop' : '')} {...nav.dropProps(null, 'root')}>
      <button className="ghost mf-crumb" onClick={() => nav.open(null)} title="Volver arriba. Arrastra algo a esta barra para sacarlo de las carpetas.">
        <Home size={14} /> {root}
      </button>
      {nav.path.map((f, i) => (
        <span key={f.id} className="mf-seg">
          <ChevronRight size={13} />
          {i === nav.path.length - 1 ? (
            <b><Folder size={14} /> {f.name}</b>
          ) : (
            <button className={'ghost mf-crumb' + (nav.dropOn === 'c:' + f.id ? ' drop' : '')} onClick={() => nav.open(f.id)} {...nav.dropProps(f.id, 'c:' + f.id)}>
              {f.name}
            </button>
          )}
        </span>
      ))}
    </div>
  )
}

/** Carpetas que se ven en la cuadrícula (las de dentro de la abierta). */
export function FolderTiles({ nav, count }: { nav: FolderNav; count(id: string): number }): JSX.Element {
  const [ctx, setCtx] = useState<{ f: MediaFolder; x: number; y: number } | null>(null)
  const [moveFor, setMoveFor] = useState<{ f: MediaFolder; x: number; y: number } | null>(null)
  const inside = (id: string): number => count(id) + nav.folders.filter((x) => x.parentId === id).length
  return (
    <>
      {nav.children.map((fo) => (
        <div
          key={fo.id}
          role="button"
          tabIndex={0}
          className={'bgtile big mf-tile' + (nav.dropOn === fo.id ? ' drop' : '')}
          data-media-folder={fo.id}
          draggable={nav.renaming !== 'f:' + fo.id}
          onDragStart={(e) => {
            e.dataTransfer.setData(FOLDER_DRAG, fo.id)
            e.dataTransfer.effectAllowed = 'move'
          }}
          onClick={() => nav.renaming !== 'f:' + fo.id && nav.open(fo.id)}
          onKeyDown={(e) => {
            if (nav.renaming === 'f:' + fo.id) return
            if (e.key === 'Enter') nav.open(fo.id)
            if (e.key === 'F2') nav.setRenaming('f:' + fo.id)
          }}
          onContextMenu={(e) => {
            e.preventDefault()
            e.stopPropagation()
            setCtx({ f: fo, x: e.clientX, y: e.clientY })
          }}
          title={`Carpeta «${fo.name}»\nClic: abrir · Arrastra cosas o carpetas encima para guardarlas aquí · Clic derecho: más opciones`}
          {...nav.dropProps(fo.id, fo.id)}
        >
          <span className="mthumb mf-ico">
            <Folder size={38} strokeWidth={1.3} />
            <span className="mf-n">{inside(fo.id)}</span>
          </span>
          {nav.renaming === 'f:' + fo.id ? (
            <RenameBox value={fo.name} onDone={(v) => (v === null ? nav.setRenaming(null) : nav.rename(fo, v))} />
          ) : (
            <span className="nm">{fo.name}</span>
          )}
        </div>
      ))}
      {ctx && (
        <ContextMenu
          at={ctx}
          onClose={() => setCtx(null)}
          items={[
            { label: 'Abrir', onClick: () => nav.open(ctx.f.id) },
            { label: 'Cambiar nombre', onClick: () => nav.setRenaming('f:' + ctx.f.id) },
            { label: 'Mover a…', onClick: () => setMoveFor(ctx) },
            { label: 'Borrar carpeta', onClick: () => nav.remove(ctx.f, inside(ctx.f.id)) }
          ]}
        />
      )}
      {moveFor && <ContextMenu at={moveFor} onClose={() => setMoveFor(null)} items={nav.moveMenu(moveFor.f.parentId, (to) => nav.moveFolder(moveFor.f.id, to), moveFor.f.id)} />}
    </>
  )
}

// --- ordenar
export type SortBy = 'name' | 'name-desc' | 'new' | 'old' | 'kind'
const SORT_LABEL: Record<SortBy, string> = { name: 'Nombre (A–Z)', 'name-desc': 'Nombre (Z–A)', new: 'Más recientes primero', old: 'Más antiguos primero', kind: 'Imágenes primero, luego vídeos' }

/** Orden elegido con el clic derecho; se recuerda por biblioteca. */
export function useSort(key: string): [SortBy, (s: SortBy) => void] {
  const [s, setS] = useState<SortBy>(() => {
    const v = localStorage.getItem('gf.sort.' + key)
    return v && v in SORT_LABEL ? (v as SortBy) : 'name'
  })
  return [
    s,
    (v) => {
      setS(v)
      localStorage.setItem('gf.sort.' + key, v)
    }
  ]
}

export function sortItems<T extends { name: string; createdAt?: string; kind?: string }>(list: T[], by: SortBy): T[] {
  const name = (a: T, b: T): number => a.name.localeCompare(b.name, 'es', { sensitivity: 'base', numeric: true })
  const date = (a: T, b: T): number => (a.createdAt ?? '').localeCompare(b.createdAt ?? '')
  const cmp: Record<SortBy, (a: T, b: T) => number> = {
    name,
    'name-desc': (a, b) => -name(a, b),
    new: (a, b) => -date(a, b) || name(a, b),
    old: (a, b) => date(a, b) || name(a, b),
    kind: (a, b) => (a.kind ?? '').localeCompare(b.kind ?? '') || name(a, b)
  }
  return [...list].sort(cmp[by])
}

/** Opciones de «Ordenar por» para el menú (con ✓ en la elegida). */
export function sortMenu(by: SortBy, set: (s: SortBy) => void, withKind = false): MenuItem[] {
  return (Object.keys(SORT_LABEL) as SortBy[])
    .filter((k) => withKind || k !== 'kind')
    .map((k) => ({ label: (k === by ? '✓ ' : '\u2003') + 'Ordenar: ' + SORT_LABEL[k], onClick: () => set(k) }))
}

/** Cuadro para escribir el nombre nuevo en la propia miniatura. Intro guarda, Esc cancela. */
export function RenameBox({ value, onDone }: { value: string; onDone(v: string | null): void }): JSX.Element {
  const ref = useRef<HTMLInputElement>(null)
  const done = useRef(false)
  useEffect(() => ref.current?.select(), [])
  const finish = (v: string | null): void => {
    if (done.current) return
    done.current = true
    onDone(v)
  }
  return (
    <input
      ref={ref}
      className="nm-edit"
      defaultValue={value}
      autoFocus
      aria-label="Nombre nuevo"
      maxLength={200}
      onClick={(e) => e.stopPropagation()}
      onDoubleClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => {
        e.stopPropagation()
        if (e.key === 'Enter') finish(e.currentTarget.value)
        if (e.key === 'Escape') finish(null)
      }}
      onBlur={(e) => finish(e.currentTarget.value)}
    />
  )
}
