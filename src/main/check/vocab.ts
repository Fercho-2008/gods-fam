/**
 * Vocabulario para la comprobación de ortografía, sacado del texto de las Biblias instaladas (sin Internet).
 * Se lee en un hilo aparte con su propia conexión de solo lectura: así no se congela el programa
 * (son cientos de miles de versículos). Se guarda en memoria hasta que cambian las Biblias.
 */
import { Worker } from 'node:worker_threads'
import { buildVocab, type Vocab } from '@shared/check'

const WORKER = `
const { parentPort, workerData } = require('node:worker_threads')
const { DatabaseSync } = require('node:sqlite')
const db = new DatabaseSync(workerData.file, { readOnly: true })
const set = new Set()
const re = /[a-záéíóúüñ]+/g
for (const r of db.prepare('SELECT text FROM bible_verses').iterate()) {
  const m = String(r.text).toLowerCase().match(re)
  if (m) for (const w of m) set.add(w)
}
db.close()
parentPort.postMessage([...set])
`

let cache: { key: string; vocab: Promise<Vocab> } | null = null

/** key = Biblias instaladas (id y nº de versículos): si cambian, se vuelve a leer. */
export function bibleVocab(dbFile: string, key: string): Promise<Vocab> {
  if (cache?.key === key) return cache.vocab
  const vocab = new Promise<Vocab>((resolve, reject) => {
    const w = new Worker(WORKER, { eval: true, workerData: { file: dbFile } })
    const timer = setTimeout(() => {
      void w.terminate()
      reject(new Error('tardó demasiado'))
    }, 60_000)
    w.once('message', (list: string[]) => {
      clearTimeout(timer)
      resolve(buildVocab([list.join(' ')]))
      void w.terminate()
    })
    w.once('error', (e) => {
      clearTimeout(timer)
      reject(e)
    })
  })
  cache = { key, vocab }
  vocab.catch(() => {
    if (cache?.vocab === vocab) cache = null
  })
  return vocab
}
