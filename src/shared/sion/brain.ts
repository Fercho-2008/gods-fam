/**
 * «Cerebro» de SION (modo avanzado): catálogo de componentes descargables, perfiles por ordenador y estado.
 * Reglas puras (sin Electron) para poder probarlas. Detalle y decisiones del usuario en docs/SION-IA.md.
 *
 * El cerebro es un programa aparte (llama.cpp, licencia MIT) que GOD'S FAM arranca y cierra:
 * apagado = 0 MB; se cierra solo tras 5 minutos sin uso; prioridad baja para no molestar a OBS ni a la proyección.
 */

export interface BrainFile {
  /** nombre con el que se guarda en %APPDATA%\GodsFam\sion\brain */
  name: string
  url: string
  sha256: string
  bytes: number
}

/** Motor llama.cpp para procesador (Windows x64), versión fijada. */
export const BRAIN_RUNTIME: BrainFile & { version: string; exe: string } = {
  version: 'b13661',
  name: 'llama-b13661-bin-win-cpu-x64.zip',
  url: 'https://github.com/ggml-org/llama.cpp/releases/download/b13661/llama-b13661-bin-win-cpu-x64.zip',
  sha256: '5dfee547daa4269d05f8bb209d23bc3c5f65bd86afb32de6044360f701c5f3ba',
  bytes: 27763138,
  exe: 'llama-server.exe'
}

/**
 * Motor llama.cpp con tarjeta gráfica (Vulkan: vale para NVIDIA, AMD e Intel sin instalar nada; 30 MB frente a los
 * 600 MB de la versión CUDA). Misma versión; huella publicada por ggml-org en la página de la versión.
 * Se usa solo con tarjeta potente (p. ej. la RTX 2060 de la iglesia): el modelo entero va a la tarjeta.
 */
export const BRAIN_RUNTIME_GPU: BrainFile & { version: string; exe: string } = {
  version: 'b13661-vulkan',
  name: 'llama-b13661-bin-win-vulkan-x64.zip',
  url: 'https://github.com/ggml-org/llama.cpp/releases/download/b13661/llama-b13661-bin-win-vulkan-x64.zip',
  sha256: '4fa8afb488df8c6865a148175e7a5e637426ee232134693b892110b15d5c38ac',
  bytes: 31157723,
  exe: 'llama-server.exe'
}

/** Motor que toca según el perfil. */
export function runtimeFor(p: BrainProfile | null): BrainFile & { version: string; exe: string } {
  return p?.gpu ? BRAIN_RUNTIME_GPU : BRAIN_RUNTIME
}

export type BrainModelId = 'qwen3-1.7b' | 'qwen3-4b'

export interface BrainModel extends BrainFile {
  id: BrainModelId
  label: string
  /** memoria aproximada mientras está cargado (MB), medida en el PC de pruebas */
  ramMb: number
  license: string
}

/** Modelos (Qwen3, Apache-2.0, del repositorio oficial de Qwen). Medidos el 23-12-2026 (docs/SION-IA.md). */
export const BRAIN_MODELS: Record<BrainModelId, BrainModel> = {
  'qwen3-1.7b': {
    id: 'qwen3-1.7b',
    label: 'Ligero (Qwen3 1.7B)',
    name: 'Qwen3-1.7B-Q8_0.gguf',
    url: 'https://huggingface.co/Qwen/Qwen3-1.7B-GGUF/resolve/main/Qwen3-1.7B-Q8_0.gguf',
    sha256: '061b54daade076b5d3362dac252678d17da8c68f07560be70818cace6590cb1a',
    bytes: 1834426016,
    ramMb: 2400,
    license: 'Apache-2.0'
  },
  'qwen3-4b': {
    id: 'qwen3-4b',
    label: 'Completo (Qwen3 4B)',
    name: 'Qwen3-4B-Q4_K_M.gguf',
    url: 'https://huggingface.co/Qwen/Qwen3-4B-GGUF/resolve/main/Qwen3-4B-Q4_K_M.gguf',
    sha256: '7485fe6f11af29433bc51cab58009521f205840f5b4ae3a32fa7f92e8534fdf5',
    bytes: 2497280256,
    ramMb: 4800,
    license: 'Apache-2.0'
  }
}

/** Únicos servidores desde los que el cerebro puede descargar (y sus redirecciones de descarga). */
export const BRAIN_HOSTS = ['github.com', 'objects.githubusercontent.com', 'release-assets.githubusercontent.com', 'huggingface.co', 'cdn-lfs.huggingface.co', 'cas-bridge.xethub.hf.co', 'cdn-lfs-us-1.hf.co', 'cdn-lfs-eu-1.hf.co', 'files.pythonhosted.org', 'www.python.org']

export function brainHostAllowed(url: string): boolean {
  try {
    const u = new URL(url)
    if (u.protocol !== 'https:') return false
    return BRAIN_HOSTS.some((h) => u.hostname === h || u.hostname.endsWith('.' + h) || u.hostname.endsWith('.hf.co') || u.hostname.endsWith('.huggingface.co'))
  } catch {
    return false
  }
}

export interface MachineInfo {
  cores: number
  totalMemMb: number
  /** tarjeta NVIDIA y su memoria (MB), si la hay */
  gpuName?: string
  gpuMemMb?: number
}

export interface BrainProfile {
  model: BrainModelId
  /** hilos del procesador para el cerebro (deja núcleos libres para OBS, Chrome y la proyección) */
  threads: number
  /** motivo, para enseñarlo en los ajustes */
  why: string
  /** el cerebro va en la tarjeta gráfica (motor Vulkan): mucho más rápido */
  gpu?: boolean
}

/**
 * Perfil según el ordenador. Con tarjeta potente (5,5 GB o más) el cerebro va en la tarjeta (motor Vulkan); si no, en el procesador.
 * - Poca memoria o tarjeta modesta (p. ej. la 940M del PC de pruebas) → modelo ligero.
 * - 16 GB o más y tarjeta potente (p. ej. la RTX 2060 de la iglesia) → modelo completo.
 */
export function pickProfile(m: MachineInfo): BrainProfile {
  const threads = Math.max(2, Math.min(6, Math.floor(m.cores / 2)))
  const strongGpu = (m.gpuMemMb ?? 0) >= 5500
  if (m.totalMemMb >= 15000 && strongGpu) return { model: 'qwen3-4b', threads, gpu: true, why: `Ordenador potente (${m.gpuName ?? 'tarjeta'} con ${Math.round((m.gpuMemMb ?? 0) / 1024)} GB): cerebro completo en la tarjeta gráfica` }
  if (m.totalMemMb < 7500) return { model: 'qwen3-1.7b', threads: Math.min(threads, 3), why: 'Poca memoria: modelo ligero' }
  return { model: 'qwen3-1.7b', threads, why: m.gpuName ? `Tarjeta modesta (${m.gpuName}): modelo ligero` : 'Sin tarjeta potente: modelo ligero' }
}

export type BrainState = 'off' | 'missing' | 'downloading' | 'starting' | 'ready' | 'error'

export interface BrainStatus {
  state: BrainState
  model: BrainModelId
  modelLabel: string
  why: string
  /** descarga: bytes bajados / total (de todo lo que falta) */
  done?: number
  total?: number
  /** memoria del proceso del cerebro (MB) cuando está cargado */
  memMb?: number
  message?: string
}

/** Minutos sin uso tras los que el cerebro se cierra solo (decisión del usuario: 5). */
export const BRAIN_IDLE_MS = 20 * 60 * 1000

export function formatBytes(n: number): string {
  if (n >= 1024 ** 3) return (n / 1024 ** 3).toFixed(1).replace('.', ',') + ' GB'
  return Math.round(n / 1024 ** 2) + ' MB'
}
