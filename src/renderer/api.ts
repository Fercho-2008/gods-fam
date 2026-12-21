import type { InvokeChannel } from '@shared/channels'
import type { IpcArgs, IpcResults } from '@shared/ipc'
import type { IpcResult } from '@shared/types'

/** Llamada tipada al proceso principal. Lanza Error con un mensaje legible si falla. */
export async function api<C extends InvokeChannel>(channel: C, ...args: IpcArgs<C>): Promise<IpcResults[C]> {
  const r = (await window.gf.invoke(channel, ...args)) as IpcResult<IpcResults[C]>
  if (!r || typeof r !== 'object' || !('ok' in r)) throw new Error('Respuesta inesperada del programa')
  if (!r.ok) throw new Error(r.error)
  return r.data
}

export function errMsg(e: unknown): string {
  return e instanceof Error ? e.message : String(e)
}
