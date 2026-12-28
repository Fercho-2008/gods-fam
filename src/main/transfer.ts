/**
 * Llevar un servicio a otro ordenador: «Exportar servicio» guarda en un solo archivo (.gfservicio) el orden del culto
 * y todo lo que necesita (canciones completas, plantillas, temporizadores, fuentes, presentaciones con sus imágenes).
 * Las imágenes y vídeos NO se copian (pueden pesar mucho): se guardan su nombre y ruta y, al importar, se enlazan si el
 * archivo está en la misma ruta. Las Biblias se buscan por su abreviatura (RVR60…) entre las instaladas.
 * Importar nunca borra ni cambia nada: solo añade (las canciones idénticas no se duplican).
 */
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync, existsSync } from 'node:fs'
import { basename, extname, join } from 'node:path'
import type { Database } from '@database/index'
import { parseMotion } from '@shared/motion'
import { parseFormat } from '@shared/format'
import type { Feed, PresentationFile, ServiceItemInput, ServiceWithItems, Song, TextTemplate, Timer } from '@shared/types'
// misma ruta que sirve gfmedia:// (sin importar mediaProtocol, que necesita Electron: así se puede probar sin él)
const presentationSlideFile = (dir: string, id: string, n: number): string => join(dir, id, String(n).padStart(3, '0') + '.png')

export const SERVICE_EXT = 'gfservicio'
const FORMAT = 'godsfam-servicio'
const MAX_FILE = 600 * 1024 * 1024

interface ExportFile {
  format: typeof FORMAT
  version: 1
  app: string
  exportedAt: string
  name: string
  items: ServiceItemInput[]
  songs: Song[]
  templates: TextTemplate[]
  timers: Timer[]
  feeds: Feed[]
  media: { id: string; kind: 'image' | 'video'; name: string; path: string }[]
  bibles: { id: string; abbrev: string; name: string }[]
  presentations: { file: PresentationFile; images: string[] }[]
}

const str = (v: unknown): string | null => (typeof v === 'string' && v ? v : null)

/** Crea el contenido del archivo de un servicio. */
export function buildServiceExport(data: Database, serviceId: string, appVersion: string, presDir: string): ExportFile {
  const svc = data.services.get(serviceId)
  const ids = (kind: string): string[] => [...new Set(svc.items.filter((i) => i.kind === kind && i.refId).map((i) => i.refId!))]
  const songs = ids('song').flatMap((id) => {
    try {
      return [data.songs.get(id)]
    } catch {
      return []
    }
  })
  const tplIds = new Set<string>([...songs.map((s) => s.templateId), ...svc.items.filter((i) => i.kind === 'text').map((i) => str(i.data.templateId))].filter((x): x is string => !!x))
  const templates = data.templates.list().filter((t) => tplIds.has(t.id))
  const timers = data.timers.list().filter((t) => ids('timer').includes(t.id))
  const feeds = data.feeds.list().filter((f) => ids('camera').includes(f.id))
  const media = [...ids('image'), ...ids('video')].flatMap((id) => {
    const m = data.media.get(id)
    return m ? [{ id: m.id, kind: m.kind, name: m.name, path: m.path }] : []
  })
  const bibleIds = new Set(svc.items.filter((i) => i.kind === 'bible').map((i) => str(i.data.bibleId)).filter((x): x is string => !!x))
  const bibles = data.bibles.list().filter((b) => bibleIds.has(b.id)).map((b) => ({ id: b.id, abbrev: b.abbrev, name: b.name }))
  const presentations = ids('presentation').flatMap((id) => {
    try {
      const file = data.presentations.get(id)
      const images: string[] = []
      for (let n = 1; n <= file.slides; n++) {
        const f = presentationSlideFile(presDir, id, n)
        images.push(existsSync(f) ? readFileSync(f).toString('base64') : '')
      }
      return [{ file, images }]
    } catch {
      return []
    }
  })
  return {
    format: FORMAT,
    version: 1,
    app: appVersion,
    exportedAt: new Date().toISOString(),
    name: svc.name,
    items: svc.items.map((i) => ({ kind: i.kind, refId: i.refId, title: i.title, data: i.data })),
    songs, templates, timers, feeds, media, bibles, presentations
  }
}

export function writeServiceExport(file: string, content: ExportFile): void {
  writeFileSync(file, JSON.stringify(content))
}

function readExport(file: string): ExportFile {
  if (statSync(file).size > MAX_FILE) throw new Error('El archivo es demasiado grande')
  let v: Partial<ExportFile>
  try {
    v = JSON.parse(readFileSync(file, 'utf8')) as Partial<ExportFile>
  } catch {
    throw new Error('El archivo no es un servicio de GOD\'S FAM o está dañado')
  }
  if (v.format !== FORMAT || v.version !== 1 || !Array.isArray(v.items)) throw new Error('El archivo no es un servicio de GOD\'S FAM o es de una versión más nueva')
  const arr = <T,>(x: T[] | undefined): T[] => (Array.isArray(x) ? x : [])
  return {
    ...(v as ExportFile),
    name: typeof v.name === 'string' && v.name.trim() ? v.name.trim().slice(0, 200) : basename(file, extname(file)),
    items: arr(v.items).slice(0, 500),
    songs: arr(v.songs), templates: arr(v.templates), timers: arr(v.timers), feeds: arr(v.feeds),
    media: arr(v.media), bibles: arr(v.bibles), presentations: arr(v.presentations)
  }
}

const KINDS = new Set(['song', 'bible', 'text', 'image', 'video', 'presentation', 'alert', 'camera', 'timer'])

/** Importa un servicio: añade lo que falta y crea un servicio nuevo con sus elementos. */
export function importServiceFile(data: Database, file: string, presDir: string): { service: ServiceWithItems; warnings: string[] } {
  const x = readExport(file)
  const warnings: string[] = []
  return data.db.tx(() => {
    // plantillas: misma nombre y ajustes = la misma
    const tplMap = new Map<string, string>()
    const localTpl = data.templates.list()
    for (const t of x.templates) {
      const { id, createdAt: _c, ...cfg } = t
      const same = localTpl.find((l) => l.name === t.name && l.font === t.font && l.variant === t.variant && l.max === t.max && l.color === t.color)
      tplMap.set(id, same ? same.id : data.templates.save(cfg).id)
    }
    // canciones: si ya hay una con el mismo título y la misma letra, se usa esa
    const songMap = new Map<string, string>()
    const local = data.songs.list({})
    for (const s of x.songs) {
      if (!s || typeof s.title !== 'string') continue
      const t = s.title.toLowerCase()
      const same = local.find((l) => (l.title.toLowerCase() === t || l.title.toLowerCase() === `${t} (importada)`) && (() => {
        try {
          return data.songs.get(l.id).lyrics.trim() === (s.lyrics ?? '').trim()
        } catch {
          return false
        }
      })())
      if (same) {
        songMap.set(s.id, same.id)
        continue
      }
      const clash = local.some((l) => l.title.toLowerCase() === s.title.toLowerCase())
      const created = data.songs.create({
        title: clash ? `${s.title} (importada)` : s.title,
        author: s.author ?? '', copyright: s.copyright ?? '', ccli: s.ccli ?? '', lyrics: s.lyrics ?? '',
        tags: Array.isArray(s.tags) ? s.tags : [], notes: s.notes ?? '', order: s.order ?? '',
        templateId: s.templateId ? tplMap.get(s.templateId) ?? null : null,
        // animaciones MOTION: se limpian (archivo de fuera); las que no valen se descartan
        motion: parseMotion(s.motion),
        // formato de la letra y cuadros: también se limpian (lo que no vale se descarta)
        format: parseFormat((s as { format?: unknown }).format)
        // los fondos propios apuntan a imágenes de otro ordenador: no se traen
      })
      songMap.set(s.id, created.id)
    }
    const timerMap = new Map<string, string>()
    for (const t of x.timers) {
      const { id, createdAt: _c, ...cfg } = t
      timerMap.set(id, data.timers.save(cfg).id)
    }
    const feedMap = new Map<string, string>()
    for (const f of x.feeds) {
      const { id, createdAt: _c, ...cfg } = f
      const same = data.feeds.list().find((l) => l.name === f.name)
      feedMap.set(id, same ? same.id : data.feeds.save(cfg).id)
    }
    const mediaMap = new Map<string, string>()
    for (const m of x.media) {
      if (typeof m.path === 'string' && existsSync(m.path)) {
        const [added] = data.media.add([m.path], 'media')
        if (added) mediaMap.set(m.id, added.id)
      } else warnings.push(`No se encuentra el archivo «${m.name}» en este ordenador (${m.path}). Añádelo de nuevo en Medios.`)
    }
    const bibleMap = new Map<string, string>()
    const localB = data.bibles.list()
    for (const b of x.bibles) {
      const l = localB.find((y) => y.abbrev.toLowerCase() === String(b.abbrev).toLowerCase())
      if (l) bibleMap.set(b.id, l.id)
      else warnings.push(`La Biblia ${b.abbrev} no está instalada en este ordenador: sus pasajes no se podrán proyectar hasta instalarla.`)
    }
    const presMap = new Map<string, string>()
    for (const p of x.presentations) {
      if (!p?.file || !Array.isArray(p.images) || !p.images.length) continue
      const id = data.presentations.newId()
      const dir = join(presDir, id)
      mkdirSync(dir, { recursive: true })
      try {
        p.images.forEach((b64, i) => {
          if (typeof b64 === 'string' && b64) writeFileSync(presentationSlideFile(presDir, id, i + 1), Buffer.from(b64, 'base64'))
        })
        const n = readdirSync(dir).filter((f) => /^\d{3}\.png$/.test(f)).length
        data.presentations.add({ id, name: String(p.file.name).slice(0, 200), source: p.file.source === 'pdf' ? 'pdf' : 'powerpoint', fileName: String(p.file.fileName).slice(0, 260), slides: n, ratio: Number(p.file.ratio) || 16 / 9 })
        presMap.set(p.file.id, id)
      } catch (e) {
        rmSync(dir, { recursive: true, force: true })
        throw e
      }
    }

    const svc = data.services.create(`${x.name} (importado)`)
    const items: ServiceItemInput[] = []
    for (const it of x.items) {
      if (!it || !KINDS.has(it.kind) || typeof it.title !== 'string') continue
      const d = { ...(it.data && typeof it.data === 'object' ? it.data : {}) } as Record<string, unknown>
      let refId = it.refId ?? null
      const map: Record<string, Map<string, string> | undefined> = { song: songMap, timer: timerMap, camera: feedMap, image: mediaMap, video: mediaMap, presentation: presMap }
      if (refId && map[it.kind]) {
        const to = map[it.kind]!.get(refId)
        if (!to) {
          if (it.kind !== 'image' && it.kind !== 'video') warnings.push(`«${it.title}» no venía completo en el archivo y no se ha añadido.`)
          continue
        }
        refId = to
      }
      if (it.kind === 'bible' && str(d.bibleId)) d.bibleId = bibleMap.get(d.bibleId as string) ?? d.bibleId
      if (it.kind === 'text' && str(d.templateId)) d.templateId = tplMap.get(d.templateId as string) ?? null
      items.push({ kind: it.kind, refId, title: it.title.slice(0, 300), data: d })
    }
    return { service: data.services.setItems(svc.id, items), warnings }
  })
}

/** Canciones desde archivos de texto: el nombre del archivo es el título y el contenido la letra. */
export function importSongTexts(data: Database, files: string[]): { added: number; skipped: string[] } {
  const skipped: string[] = []
  let added = 0
  data.db.tx(() => {
    for (const f of files) {
      try {
        if (statSync(f).size > 2 * 1024 * 1024) throw new Error('demasiado grande')
        let text = readFileSync(f).toString('utf8')
        // archivos guardados en ANSI (Bloc de notas antiguo): si hay caracteres inválidos se leen como Windows-1252
        if (text.includes('\uFFFD')) text = new TextDecoder('windows-1252').decode(readFileSync(f))
        text = text.replace(/^\uFEFF/, '').replace(/\r\n?/g, '\n').trim()
        if (!text) throw new Error('vacío')
        data.songs.create({ title: basename(f, extname(f)).slice(0, 200), lyrics: text.slice(0, 100_000) })
        added++
      } catch (e) {
        skipped.push(`${basename(f)} (${e instanceof Error ? e.message : e})`)
      }
    }
  })
  return { added, skipped }
}
