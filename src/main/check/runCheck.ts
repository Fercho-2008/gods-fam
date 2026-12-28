/**
 * GOD'S FAM CHECK, parte del proceso principal: servicio, canciones, Biblia, archivos y pantallas.
 * Solo lee: no cambia ni borra nada. Las cámaras y la reproducción real de vídeos se comprueban en la interfaz.
 */
import { createHash } from 'node:crypto'
import { constants } from 'node:fs'
import { access, open, stat } from 'node:fs/promises'
import { extname } from 'node:path'
import { lyricsIssues, spellingIssues, words, type CheckItem, type CheckReport, type Misspelling } from '@shared/check'
import type { DisplayInfo, MediaItem, OutputStatus, Song } from '@shared/types'
import type { Database } from '@database/index'
import { bibleVocab } from './vocab'
import { findProjection } from '@shared/screens'

export interface CheckEnv {
  data: Database
  dbFile: string
  displays: DisplayInfo[]
  output: OutputStatus
  /** app.getGPUFeatureStatus() */
  gpu: Record<string, string>
}

const RISKY_VIDEO = new Set(['mkv', 'mov', 'ogv', 'm4v'])

/**
 * Posibles faltas de una letra (editor de canciones): diccionario = texto de las Biblias instaladas
 * + palabras que salen en 2 o más canciones. Sin Biblias devuelve lista vacía.
 */
export async function songSpelling(data: CheckEnv['data'], dbFile: string, text: string): Promise<Misspelling[]> {
  const bibles = data.bibles.list()
  if (!bibles.length) return []
  const vocab = await bibleVocab(dbFile, bibles.map((b) => `${b.id}:${b.verseCount}`).join(','))
  const seen = new Map<string, number>()
  for (const r of data.db.all<{ lyrics: string }>('SELECT lyrics FROM songs')) for (const w of new Set(words(r.lyrics ?? ''))) seen.set(w, (seen.get(w) ?? 0) + 1)
  const known = new Set([...seen].filter(([, n]) => n >= 2).map(([w]) => w))
  return spellingIssues(text, vocab, known)
}

export async function runMainChecks(env: CheckEnv): Promise<Omit<CheckReport, 'ranAt'>> {
  const { data } = env
  const items: CheckItem[] = []
  const skipped: string[] = []
  const add = (i: CheckItem): void => void items.push(i)
  const settings = data.settings.get()
  const service = (() => {
    const id = settings.service.currentServiceId
    return id && data.services.exists(id) ? data.services.get(id) : null
  })()

  // ---------------- servicio y canciones
  const songs: Song[] = []
  if (!service) {
    add({ level: 'warning', area: 'service', title: 'No hay ningún servicio abierto', fix: 'Crea uno con «Nuevo servicio» o abre uno anterior.' })
  } else {
    if (!service.items.length)
      add({ level: 'warning', area: 'service', title: `El servicio «${service.name}» está vacío`, fix: 'Añade las canciones, versículos y medios del culto: arrástralos desde la biblioteca o usa «Añadir al servicio».' })
    for (const it of service.items) {
      const where = `Elemento ${it.position + 1} del servicio`
      if (it.kind === 'song') {
        try {
          if (!it.refId) throw new Error()
          songs.push(data.songs.get(it.refId))
        } catch {
          add({ level: 'error', area: 'songs', title: `La canción «${it.title}» ya no existe`, detail: where, fix: 'Quítala del servicio y vuelve a añadirla desde la biblioteca (quizá se borró o se renombró).' })
        }
      } else if (it.kind === 'timer') {
        if (!data.timers.list().some((t) => t.id === it.refId))
          add({ level: 'error', area: 'service', title: `El temporizador «${it.title}» ya no existe`, detail: where, fix: 'Quítalo del servicio y añade otro desde Medios → Temporizadores.' })
      } else if (it.kind === 'camera') {
        if (!data.feeds.list().some((f) => f.id === it.refId))
          add({ level: 'error', area: 'feeds', title: `La fuente «${it.title}» ya no existe`, detail: where, fix: 'Quítala del servicio y añádela de nuevo desde Medios → Fuentes.' })
      } else if (it.kind === 'text' || it.kind === 'presentation' || it.kind === 'alert') {
        add({ level: 'warning', area: 'service', title: `«${it.title}» no se puede proyectar todavía`, detail: where, fix: 'Este tipo de elemento aún no está disponible en GOD\'S FAM. Quítalo o sustitúyelo.' })
      }
    }
    for (const s of songs) for (const i of lyricsIssues(s.title, s.lyrics, s.order)) add(i)
  }

  // ---------------- Biblia
  const bibles = data.bibles.list()
  const bibleItems = service?.items.filter((i) => i.kind === 'bible') ?? []
  if (!bibles.length) {
    add({ level: bibleItems.length ? 'error' : 'warning', area: 'bible', title: 'No hay ninguna Biblia instalada', fix: 'Pestaña Biblia → «Importar» y elige los archivos de tus traducciones.' })
  }
  for (const b of bibles) {
    const books = data.bibles.books(b.id).length
    if (!books || !b.verseCount)
      add({ level: 'error', area: 'bible', title: `La Biblia ${b.abbrev} está dañada o vacía`, detail: `${books} libros, ${b.verseCount} versículos`, fix: 'Quítala (clic derecho en su pestaña) y vuelve a importarla desde el archivo original.' })
    else if (b.verseCount < 25_000)
      add({ level: 'tip', area: 'bible', title: `La Biblia ${b.abbrev} está incompleta`, detail: `${books} libros, ${b.verseCount} versículos (una completa tiene unos 31 000)`, fix: 'Es normal si solo trae el Nuevo Testamento. Para el Antiguo Testamento usa otra traducción.' })
  }
  if (settings.bible.currentId && bibles.length && !bibles.some((b) => b.id === settings.bible.currentId))
    add({ level: 'tip', area: 'bible', title: 'La traducción elegida ya no está instalada', fix: 'Elige otra pestaña en la Biblia.' })
  for (const it of bibleItems) {
    const d = it.data as { bibleId?: string; book?: number; chapter?: number; from?: number; to?: number }
    if (!d.bibleId || ![d.book, d.chapter, d.from, d.to].every((n) => typeof n === 'number')) {
      add({ level: 'error', area: 'bible', title: `El pasaje «${it.title}» está dañado`, detail: `Elemento ${it.position + 1} del servicio`, fix: 'Quítalo y vuelve a añadirlo desde la Biblia.' })
      continue
    }
    if (!bibles.some((b) => b.id === d.bibleId)) {
      add({ level: 'error', area: 'bible', title: `«${it.title}» usa una traducción que no está instalada (${d.bibleId})`, detail: `Elemento ${it.position + 1} del servicio`, fix: 'Importa esa traducción o vuelve a añadir el pasaje con otra.' })
      continue
    }
    try {
      data.bibles.passage(d.bibleId, { book: d.book!, chapter: d.chapter!, from: d.from!, to: d.to! })
    } catch (e) {
      add({ level: 'error', area: 'bible', title: `No se puede cargar «${it.title}»`, detail: e instanceof Error ? e.message : String(e), fix: 'Comprueba la cita y vuelve a añadir el pasaje desde la Biblia.' })
    }
  }

  // ---------------- ortografía de las canciones del servicio
  if (songs.length) {
    if (!bibles.length) skipped.push('Ortografía: hace falta al menos una Biblia instalada (se usa su texto como diccionario).')
    else {
      try {
        const vocab = await bibleVocab(env.dbFile, bibles.map((b) => `${b.id}:${b.verseCount}`).join(','))
        // palabras que salen en 2 o más canciones de la biblioteca se dan por buenas
        const seen = new Map<string, number>()
        for (const r of data.db.all<{ lyrics: string }>('SELECT lyrics FROM songs')) for (const w of new Set(words(r.lyrics ?? ''))) seen.set(w, (seen.get(w) ?? 0) + 1)
        const known = new Set([...seen].filter(([, n]) => n >= 2).map(([w]) => w))
        for (const s of songs) {
          const bad = spellingIssues(`${s.title}\n${s.lyrics}`, vocab, known)
          if (bad.length)
            add({ level: 'tip', area: 'songs', title: `Posibles faltas en «${s.title}»`, detail: bad.slice(0, 8).map((m) => `${m.word} → ${m.suggestion}`).join(' · ') + (bad.length > 8 ? ` y ${bad.length - 8} más` : ''), fix: 'Revísalas en el editor. Es una sugerencia: los nombres propios o palabras poco comunes pueden estar bien escritos.' })
        }
      } catch (e) {
        skipped.push(`Ortografía: no se pudo preparar el diccionario (${e instanceof Error ? e.message : e}).`)
      }
    }
  }

  // ---------------- imágenes y vídeos
  const media = data.media.list()
  const used = new Map<string, string>()
  const p = settings.projection
  for (const [id, why] of [[p.songBackgroundId, 'fondo de las canciones'], [p.bibleBackgroundId, 'fondo de los versículos'], [p.timerBackgroundId, 'fondo de los temporizadores'], [p.logoId, 'logo']] as const) if (id) used.set(id, why)
  for (const it of service?.items ?? []) if ((it.kind === 'image' || it.kind === 'video') && it.refId) used.set(it.refId, `elemento ${it.position + 1} del servicio`)
  for (const s of songs) {
    if (s.backgrounds.song) used.set(s.backgrounds.song, `fondo de «${s.title}»`)
    for (const id of Object.values(s.backgrounds.slides)) used.set(id, `fondo de una diapositiva de «${s.title}»`)
  }
  for (const [id, why] of used)
    if (!media.some((m) => m.id === id)) add({ level: 'error', area: 'media', title: `Falta un archivo que se usa como ${why}`, fix: 'Ya no está en la biblioteca de medios. Elige otro fondo o vuelve a añadir el archivo.' })
  const sizes = new Map<number, MediaItem[]>()
  for (const m of media) {
    const why = used.get(m.id)
    try {
      const st = await stat(m.path)
      await access(m.path, constants.R_OK)
      if (!st.size) throw new Error('el archivo está vacío')
      const list = sizes.get(st.size) ?? []
      list.push(m)
      sizes.set(st.size, list)
    } catch (e) {
      const code = (e as NodeJS.ErrnoException).code
      add({
        level: why ? 'error' : 'warning', area: 'media',
        title: code === 'ENOENT' ? `No se encuentra «${m.name}»` : `No se puede abrir «${m.name}»`,
        detail: `${m.path}${why ? ` · se usa como ${why}` : ''}`,
        fix: code === 'ENOENT' ? 'Se movió, se renombró o está en un disco/USB desconectado. Conéctalo o vuelve a añadir el archivo desde su nueva carpeta.' : 'Comprueba que no esté abierto en otro programa ni protegido, y vuelve a añadirlo.'
      })
      continue
    }
    if (m.kind === 'video' && RISKY_VIDEO.has(extname(m.path).slice(1).toLowerCase()))
      add({ level: why ? 'warning' : 'tip', area: 'media', title: `«${m.name}» tiene un formato que puede no reproducirse`, detail: `${extname(m.path)}${why ? ` · se usa como ${why}` : ''}`, fix: 'Si se ve negro o sin imagen, conviértelo a MP4 (H.264) con un conversor gratuito como HandBrake.' })
  }
  // duplicados: mismo tamaño y mismo comienzo del archivo (solo aviso, nunca se borran)
  for (const list of sizes.values()) {
    if (list.length < 2) continue
    const byHash = new Map<string, MediaItem[]>()
    for (const m of list) {
      const h = await headHash(m.path).catch(() => null)
      if (!h) continue
      byHash.set(h, [...(byHash.get(h) ?? []), m])
    }
    for (const dup of byHash.values())
      if (dup.length > 1) add({ level: 'tip', area: 'media', title: `Archivo repetido ${dup.length} veces`, detail: dup.map((m) => m.path).join(' · '), fix: 'No pasa nada, pero puedes quitar las copias de la biblioteca para tenerla más ordenada. GOD\'S FAM no borra nada.' })
  }

  // ---------------- pantallas y proyección
  const { displays, output } = env
  const chosen = findProjection(displays, settings.outputs.projectionDisplayId, settings.outputs.projectionDisplayLabel ?? '') ?? undefined
  const spare = displays.find((d) => !d.isPrimary)
  const px = (d: DisplayInfo): string => `${Math.round(d.bounds.width * d.scaleFactor)}×${Math.round(d.bounds.height * d.scaleFactor)}`
  if (displays.length < 2) {
    add({ level: 'warning', area: 'screens', title: 'Solo se detecta una pantalla', detail: displays[0] ? `${displays[0].label} (${px(displays[0])})` : undefined, fix: 'Conecta el proyector o la TV y ponla en modo «Extender» (tecla Windows + P). Mientras tanto, la proyección se abre encima del programa (Esc para volver).' })
  } else {
    // la elegida ya no aparece (Windows le cambió el número o el nombre), pero hay otra pantalla: se proyecta en ella
    if (settings.outputs.projectionDisplayId != null && !chosen)
      add({ level: 'tip', area: 'screens', title: `Se proyecta en «${spare?.label ?? 'la segunda pantalla'}»`, detail: 'La pantalla elegida en Ajustes ya no aparece con el mismo nombre, así que se usa la otra pantalla automáticamente.', fix: 'Si es la correcta, no hace falta hacer nada. Para fijarla: Ajustes → Pantallas y salidas.' })
    else if (chosen?.isPrimary)
      add({ level: 'warning', area: 'screens', title: 'La proyección está puesta en la pantalla principal', detail: `${chosen.label} (${px(chosen)})`, fix: 'Ajustes → Pantallas y salidas: elige la pantalla del proyector, no la del ordenador.' })
    else if (!chosen)
      add({ level: 'tip', area: 'screens', title: 'No hay pantalla de proyección elegida', fix: 'Se usará la segunda pantalla automáticamente. Puedes fijarla en Ajustes → Pantallas y salidas.' })
    if (!output.open) add({ level: 'tip', area: 'screens', title: 'La proyección está apagada', fix: 'Pulsa «Proyectar» (F5) cuando vaya a empezar el culto.' })
  }
  const target = chosen ?? displays.find((d) => !d.isPrimary)
  if (target) {
    const w = target.bounds.width * target.scaleFactor
    const h = target.bounds.height * target.scaleFactor
    if (w < 1280 || h < 720) add({ level: 'tip', area: 'screens', title: `La pantalla de proyección tiene poca resolución (${px(target)})`, fix: 'Si el proyector lo admite, sube la resolución en Configuración de pantalla de Windows (1920×1080 es lo ideal).' })
    if (target.refreshRate && target.refreshRate < 50) add({ level: 'tip', area: 'screens', title: `La pantalla de proyección va a ${target.refreshRate} Hz`, fix: 'Los vídeos se verán más fluidos a 60 Hz (Configuración de pantalla avanzada de Windows).' })
  }

  // ---------------- equipo
  const g = env.gpu
  if (/disabled|software|unavailable/.test(g.gpu_compositing ?? ''))
    add({ level: 'warning', area: 'system', title: 'La aceleración gráfica está desactivada', detail: `Composición: ${g.gpu_compositing}`, fix: 'Actualiza el controlador de la tarjeta gráfica (NVIDIA/Intel). Sin aceleración los vídeos pueden ir a tirones.' })
  else if (/disabled|software|unavailable/.test(g.video_decode ?? ''))
    add({ level: 'tip', area: 'system', title: 'La descodificación de vídeo por hardware no está disponible', detail: `Vídeo: ${g.video_decode}`, fix: 'Actualiza el controlador gráfico. Mientras tanto, usa vídeos de 1080p o menos.' })
  return { items, skipped }
}

/** Huella de los primeros 64 KB (basta para reconocer copias del mismo archivo con el mismo tamaño). */
async function headHash(path: string): Promise<string> {
  const f = await open(path, 'r')
  try {
    const buf = Buffer.alloc(65_536)
    const { bytesRead } = await f.read(buf, 0, buf.length, 0)
    return createHash('sha1').update(buf.subarray(0, bytesRead)).digest('hex')
  } finally {
    await f.close()
  }
}
