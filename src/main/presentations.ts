/**
 * Importar presentaciones: cada diapositiva (PowerPoint) o página (PDF) se convierte en una imagen PNG de 1920 px
 * dentro de %APPDATA%\GodsFam\presentations\<id>\. Así se proyecta igual en cualquier PC, sin PowerPoint abierto y sin Internet.
 *
 * - PowerPoint (.pptx, .ppt, .ppsx, .pps, .odp): usa el PowerPoint instalado en el equipo (automatización COM).
 *   Las diapositivas ocultas no se importan. Las animaciones y los vídeos incrustados no se conservan.
 * - PDF: usa el lector de PDF que trae Windows 10/11 (Windows.Data.Pdf), sin instalar nada.
 * Los scripts se pasan codificados (-EncodedCommand) y las rutas por variables de entorno: nada se interpreta como orden.
 */
import { spawn } from 'node:child_process'
import { existsSync, mkdirSync, readdirSync, rmSync } from 'node:fs'
import { basename, extname, join, resolve } from 'node:path'
import type { Database } from '@database/index'
import type { PresentationFile } from '@shared/types'

export const PPT_EXT = ['pptx', 'ppt', 'ppsx', 'pps', 'odp']
export const PDF_EXT = ['pdf']

const PPT_SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'
$inv = [Globalization.CultureInfo]::InvariantCulture
try { $pp = New-Object -ComObject PowerPoint.Application } catch { [Console]::Error.WriteLine('NOPPT'); exit 3 }
$pres = $pp.Presentations.Open($env:GF_SRC, -1, 0, 0)
try {
  $w = $pres.PageSetup.SlideWidth; $h = $pres.PageSetup.SlideHeight
  'RATIO ' + [string]::Format($inv, '{0}', $w / $h)
  'TOTAL ' + $pres.Slides.Count
  $H = [int][Math]::Round(1920 * $h / $w)
  $k = 0
  foreach ($s in $pres.Slides) {
    if ($s.SlideShowTransition.Hidden -ne 0) { continue }
    $k++
    $s.Export((Join-Path $env:GF_OUT ('{0:D3}.png' -f $k)), 'PNG', 1920, $H)
    'PAGE ' + $k
  }
  'DONE ' + $k
} finally {
  $pres.Close()
  if ($pp.Presentations.Count -eq 0) { $pp.Quit() }
  [void][Runtime.InteropServices.Marshal]::ReleaseComObject($pp)
}
`

const PDF_SCRIPT = String.raw`
$ErrorActionPreference = 'Stop'
$inv = [Globalization.CultureInfo]::InvariantCulture
Add-Type -AssemblyName System.Runtime.WindowsRuntime
$ext = [System.WindowsRuntimeSystemExtensions].GetMethods() | Where-Object { $_.Name -eq 'AsTask' -and $_.GetParameters().Count -eq 1 }
$asOp = $ext | Where-Object { $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncOperation${'`'}1' } | Select-Object -First 1
$asAct = $ext | Where-Object { $_.GetParameters()[0].ParameterType.Name -eq 'IAsyncAction' } | Select-Object -First 1
function Wait-Op($op, [Type]$t) { $task = $asOp.MakeGenericMethod($t).Invoke($null, @($op)); [void]$task.Wait(-1); $task.Result }
function Wait-Act($op) { $task = $asAct.Invoke($null, @($op)); [void]$task.Wait(-1) }
[void][Windows.Storage.StorageFile, Windows.Storage, ContentType = WindowsRuntime]
[void][Windows.Storage.StorageFolder, Windows.Storage, ContentType = WindowsRuntime]
[void][Windows.Data.Pdf.PdfDocument, Windows.Data.Pdf, ContentType = WindowsRuntime]
[void][Windows.Storage.Streams.IRandomAccessStream, Windows.Storage.Streams, ContentType = WindowsRuntime]
$file = Wait-Op ([Windows.Storage.StorageFile]::GetFileFromPathAsync($env:GF_SRC)) ([Windows.Storage.StorageFile])
$doc = Wait-Op ([Windows.Data.Pdf.PdfDocument]::LoadFromFileAsync($file)) ([Windows.Data.Pdf.PdfDocument])
$folder = Wait-Op ([Windows.Storage.StorageFolder]::GetFolderFromPathAsync($env:GF_OUT)) ([Windows.Storage.StorageFolder])
$n = [int]$doc.PageCount
'TOTAL ' + $n
for ($i = 0; $i -lt $n; $i++) {
  $page = $doc.GetPage($i)
  if ($i -eq 0) { 'RATIO ' + [string]::Format($inv, '{0}', $page.Size.Width / $page.Size.Height) }
  $opt = New-Object Windows.Data.Pdf.PdfPageRenderOptions
  $opt.DestinationWidth = 1920
  $opt.DestinationHeight = [uint32][Math]::Round(1920 * $page.Size.Height / $page.Size.Width)
  $out = Wait-Op ($folder.CreateFileAsync(('{0:D3}.png' -f ($i + 1)), [Windows.Storage.CreationCollisionOption]::ReplaceExisting)) ([Windows.Storage.StorageFile])
  $stream = Wait-Op ($out.OpenAsync([Windows.Storage.FileAccessMode]::ReadWrite)) ([Windows.Storage.Streams.IRandomAccessStream])
  try { Wait-Act ($page.RenderToStreamAsync($stream, $opt)) } finally { $stream.Dispose(); $page.Dispose() }
  'PAGE ' + ($i + 1)
}
'DONE ' + $n
`

function runScript(script: string, env: Record<string, string>, onLine: (l: string) => void, timeoutMs: number): Promise<string> {
  return new Promise((resolve, reject) => {
    const encoded = Buffer.from("$ProgressPreference = 'SilentlyContinue'\n" + script, 'utf16le').toString('base64')
    const ps = spawn('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-EncodedCommand', encoded], {
      env: { ...process.env, ...env },
      windowsHide: true
    })
    let err = ''
    let buf = ''
    ps.stdout.setEncoding('utf8')
    ps.stdout.on('data', (d: string) => {
      buf += d
      let i: number
      while ((i = buf.indexOf('\n')) >= 0) {
        const l = buf.slice(0, i).trim()
        buf = buf.slice(i + 1)
        if (l) onLine(l)
      }
    })
    ps.stderr.setEncoding('utf8')
    ps.stderr.on('data', (d: string) => (err += d))
    const t = setTimeout(() => {
      ps.kill()
      reject(new Error('La conversión tardó demasiado y se ha cancelado'))
    }, timeoutMs)
    ps.on('error', (e) => {
      clearTimeout(t)
      reject(e)
    })
    ps.on('close', (code) => {
      clearTimeout(t)
      if (buf.trim()) onLine(buf.trim())
      if (code === 0) resolve(err)
      else reject(new Error(err.includes('NOPPT') ? 'NOPPT' : 'el archivo no se puede abrir (puede estar dañado, protegido con contraseña o abierto en otro programa)'))
    })
  })
}

/** Convierte el archivo y lo registra. Si algo falla, borra la carpeta a medias y lanza un error comprensible. */
export async function importPresentation(src: string, dir: string, data: Database, onProgress: (done: number, total: number) => void): Promise<PresentationFile> {
  if (process.platform !== 'win32') throw new Error('Importar presentaciones solo funciona en Windows')
  const ext = extname(src).slice(1).toLowerCase()
  const isPdf = PDF_EXT.includes(ext)
  if (!isPdf && !PPT_EXT.includes(ext)) throw new Error('Formato no admitido: elige un PowerPoint o un PDF')
  if (!existsSync(src)) throw new Error('El archivo ya no existe')
  const id = data.presentations.newId()
  const out = join(dir, id)
  mkdirSync(out, { recursive: true })
  let total = 0
  let ratio = 16 / 9
  let done = 0
  try {
    await runScript(
      isPdf ? PDF_SCRIPT : PPT_SCRIPT,
      // rutas con barras de Windows: el lector de PDF de Windows no acepta «/»
      { GF_SRC: resolve(src), GF_OUT: resolve(out) },
      (l) => {
        const [k, v] = l.split(' ')
        if (k === 'TOTAL') total = Number(v) || 0
        else if (k === 'RATIO' && Number(v) > 0.2 && Number(v) < 5) ratio = Number(v)
        else if (k === 'PAGE') {
          done = Number(v) || done
          onProgress(done, total)
        }
      },
      10 * 60_000
    )
    const files = readdirSync(out).filter((f) => /^\d{3}\.png$/.test(f)).length
    if (!files) throw new Error(isPdf ? 'El PDF no tiene páginas' : 'La presentación no tiene diapositivas visibles')
    const name = basename(src, extname(src)).slice(0, 200) || 'Presentación'
    return data.presentations.add({ id, name, source: isPdf ? 'pdf' : 'powerpoint', fileName: basename(src).slice(0, 260), slides: files, ratio: Math.round(ratio * 10000) / 10000 })
  } catch (e) {
    rmSync(out, { recursive: true, force: true })
    const msg = e instanceof Error ? e.message : String(e)
    if (msg === 'NOPPT') throw new Error('Para importar PowerPoint hace falta tener Microsoft PowerPoint instalado en este ordenador. Alternativa: en PowerPoint, «Guardar como» → PDF, e importa el PDF.')
    throw new Error(`No se ha podido importar «${basename(src)}»: ${msg}`)
  }
}

/** Borra la presentación y sus imágenes. */
export function removePresentation(id: string, dir: string, data: Database): void {
  data.presentations.get(id)
  data.presentations.remove(id)
  const out = join(dir, id)
  if (/^[0-9a-f-]{36}$/.test(id) && existsSync(out)) rmSync(out, { recursive: true, force: true })
}
