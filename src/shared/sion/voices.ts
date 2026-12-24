/**
 * Voces naturales de SION (0.6.0), en los DOS modos. Decisión del usuario (23-12-2026): cada asistente tiene su voz fija.
 * Motor: Piper 1.5 (GPL-3.0) como PROGRAMA APARTE (un Python portátil propio + resources/sion/voz.py), nunca mezclado con
 * el código de GOD'S FAM. Todo se descarga una vez con la huella comprobada; si falta algo, habla la voz de Windows.
 */
import type { AssistantId } from './assistants'
import type { BrainFile } from './brain'

const PY = 'https://files.pythonhosted.org/packages/'

/** Python 3.12.10 portátil (python.org) y los paquetes exactos de Piper 1.5 (PyPI), comprobados el 24-12-2026. */
export const VOICE_PYTHON: BrainFile = {
  name: 'python-3.12.10-embed-amd64.zip',
  url: 'https://www.python.org/ftp/python/3.12.10/python-3.12.10-embed-amd64.zip',
  sha256: '4acbed6dd1c744b0376e3b1cf57ce906f9dc9e95e68824584c8099a63025a3c3',
  bytes: 11133606
}

export const VOICE_WHEELS: BrainFile[] = [
  { name: 'piper_tts-1.9.2-cp39-abi3-win_amd64.whl', url: PY + '2e/22/61932d4cc8cd39fe970a7ede457e32babee43bbc2b0ace51e235456ddb57/piper_tts-1.9.2-cp39-abi3-win_amd64.whl', sha256: '0c89e953a9a8dd43fbac1137774607a6d8dc41364575c8ac743e17f5b1ff526c', bytes: 34802488 },
  { name: 'onnxruntime-1.32.0-cp312-cp312-win_amd64.whl', url: PY + 'a9/3e/27039badc39a1b01628b6b40b1ff1bf4a886e6dfb2f311c483606b7c86f7/onnxruntime-1.32.0-cp312-cp312-win_amd64.whl', sha256: 'efe7456952c243a05a53d5b8732953625144642c2f3989094277f6217f0c0c40', bytes: 16698767 },
  { name: 'numpy-2.5.5-cp312-cp312-win_amd64.whl', url: PY + 'd1/71/b1ce51834c21020d189332979d38ba7350eb6cd7ca8c8ec424a663b0ca6f/numpy-2.5.5-cp312-cp312-win_amd64.whl', sha256: '919eb420662b0b4ba34889df503f3d5329775b0c1d5f7e5f5af4fba8315b1e30', bytes: 12580189 },
  { name: 'protobuf-7.37.1-cp310-abi3-win_amd64.whl', url: PY + '42/58/ad17a11e101083565f338e9d21aa31bff4a10a81cbfec25f3dc6153bee11/protobuf-7.37.1-cp310-abi3-win_amd64.whl', sha256: '95e9203bdda228df098d4edee78602d00d31939189cddebd488e2c3990834cc8', bytes: 473735 },
  { name: 'packaging-26.4-py3-none-any.whl', url: PY + 'ba/7b/5504f91c9c2733f693d7759e50ede5d27119d4da7e5836c46d3b5ff81d56/packaging-26.4-py3-none-any.whl', sha256: '81383611a09c1bc0b08b76e0fd5829d7c6824c65b27a6aee339da133f4233ea2', bytes: 140049 },
  { name: 'flatbuffers-26.12.11-py3-none-any.whl', url: PY + 'e6/7f/bcc7654037a71c703a330be75a85a76b0b548c8d0edbfe092a662d268724/flatbuffers-26.12.11-py3-none-any.whl', sha256: 'd66fbef33012bcb895eed8254f91ced8c3d5ef4ed6019ae3fe96195edd53e6b3', bytes: 30962 },
  { name: 'pathvalidate-3.3.1-py3-none-any.whl', url: PY + '9a/70/875f4a23bfc4731703a5835487d0d2fb999031bd415e7d17c0ae615c18b7/pathvalidate-3.3.1-py3-none-any.whl', sha256: '5263baab691f8e1af96092fa5137ee17df5bdfbd6cff1fcac4d6ef4bc2e1735f', bytes: 24305 }
]

/** Versión del motor instalado (carpeta propia: al cambiar de versión se instala al lado y luego se borra la vieja). */
export const VOICE_RUNTIME_VERSION = 'piper-1.9.2-py3.12.10'

export interface NaturalVoice {
  label: string
  credit: string
  model: BrainFile
  config: BrainFile
  speaker?: number
  length?: number
  noise?: number
  noisew?: number
  /** silencio entre frases (s) */
  silence: number
  /** tono: se reproduce un poco más rápido sin conservar el tono (EDÉN más aguda) */
  pitch: number
}

const HF = 'https://huggingface.co/'

export const NATURAL_VOICES: Record<AssistantId, NaturalVoice> = {
  sion: {
    label: 'Bruno (España)',
    credit: 'Voz «Bruno» de Dancenteno (Apache-2.0)',
    model: { name: 'es_ES-bruno-ultimo-medium.onnx', url: HF + 'Dancenteno/voz-bruno-piper/resolve/main/es_ES-bruno-ultimo-medium.onnx', sha256: '493c5ae6f14b4ede123ba350ffce8ad0a5787b232445772491dc0e3cb1fcbc71', bytes: 63516051 },
    config: { name: 'es_ES-bruno-ultimo-medium.onnx.json', url: HF + 'Dancenteno/voz-bruno-piper/resolve/main/es_ES-bruno-ultimo-medium.onnx.json', sha256: '70b6b3aea98a66cdadf1d1dc75bfb5798a463994d8c7e39a8558de71e4126e25', bytes: 5684 },
    silence: 0.3,
    pitch: 1
  },
  shalom: {
    label: 'Claude mejorada (México)',
    credit: 'Voz «claude» de HirCoir (Apache-2.0)',
    model: { name: 'es_MX-claude-14947-epoch-high.onnx', url: HF + 'spaces/HirCoir/Piper-TTS-Spanish/resolve/main/es_MX-claude-14947-epoch-high.onnx', sha256: '3ef40a71ea63852cd8ab7e6fa7d2ecdcfa67a0b47c9c48e3f10e02ee02083ea0', bytes: 63122309 },
    config: { name: 'es_MX-claude-14947-epoch-high.onnx.json', url: HF + 'spaces/HirCoir/Piper-TTS-Spanish/resolve/main/es_MX-claude-14947-epoch-high.onnx.json', sha256: '36ae0277a0684f0cb0c4be4acc55904f5fa4ff28fd461453fe1d2f9a5655466f', bytes: 7095 },
    silence: 0.25,
    pitch: 1
  },
  eden: {
    label: 'Sharvard mujer, más aguda (España)',
    credit: 'Voz «sharvard» (Universidad de Edimburgo, CC BY 3.0)',
    model: { name: 'es_ES-sharvard-medium.onnx', url: HF + 'rhasspy/piper-voices/resolve/v1.0.0/es/es_ES/sharvard/medium/es_ES-sharvard-medium.onnx', sha256: '40febfb1679c69a4505ff311dc136e121e3419a13a290ef264fdf43ddedd0fb1', bytes: 76733615 },
    config: { name: 'es_ES-sharvard-medium.onnx.json', url: HF + 'rhasspy/piper-voices/resolve/v1.0.0/es/es_ES/sharvard/medium/es_ES-sharvard-medium.onnx.json', sha256: '7438c9b699c72b0c3388dae1b68d3f364dc66a2150fe554a1c11f03372957b2c', bytes: 4903 },
    speaker: 1,
    length: 1.0,
    noise: 0.75,
    noisew: 0.9,
    silence: 0.25,
    pitch: 1.09
  }
}

export interface VoiceStatus {
  state: 'off' | 'missing' | 'downloading' | 'starting' | 'ready' | 'error'
  done?: number
  total?: number
  memMb?: number
  message?: string
}

/** Velocidad del asistente (ajuste rate, 0,6–1,6) → length_scale de Piper (más alto = más despacio). */
export function lengthFor(rate: number, base = 1): number {
  return Math.round((base / Math.min(1.6, Math.max(0.6, rate))) * 100) / 100
}

/** Todos los archivos a descargar (motor + las tres voces). */
export function allVoiceFiles(): BrainFile[] {
  return [VOICE_PYTHON, ...VOICE_WHEELS, ...Object.values(NATURAL_VOICES).flatMap((v) => [v.model, v.config])]
}
