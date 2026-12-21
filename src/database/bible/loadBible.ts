/** Abre un archivo de Biblia de cualquiera de los formatos admitidos: .gfb (propio) o .ewb (moderno o antiguo). */
import { closeSync, openSync, readFileSync, readSync } from 'node:fs'
import { parseEwb, type ParsedBible } from './ewb'
import { isEwb2009, parseEwb2009 } from './ewb2009'
import { decodeGfb, isGfb } from './gfb'

export function loadBibleFile(path: string): ParsedBible {
  const head = Buffer.alloc(32)
  const fd = openSync(path, 'r')
  try {
    readSync(fd, head, 0, 32, 0)
  } finally {
    closeSync(fd)
  }
  if (isGfb(head)) return decodeGfb(readFileSync(path))
  if (isEwb2009(head)) return parseEwb2009(path)
  return parseEwb(path)
}
