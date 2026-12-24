// OBS falso para el laboratorio: servidor WebSocket mínimo (sin paquetes) que habla obs-websocket 5 sin contraseña.
// Uso con sion-ordenes:  GF_LAB_SETUP=tests/lab/obs-falso.mjs node tests/lab/sion-ordenes.mjs <capturas> -- "frase" ...
// Activa la conexión con OBS en GOD'S FAM y, al terminar, muestra las peticiones que recibió.
import { createHash } from 'node:crypto'
import { createServer } from 'node:http'

export function startFakeObs() {
  const st = { streaming: true, recording: false, scene: 'Cámara 1', transition: 'Desvanecer', duration: 300 }
  const scenes = ['Cámara 1', 'Cámara 2', 'Pantalla']
  const requests = []
  let sock = null
  let buf = Buffer.alloc(0)
  const send = (o) => {
    const p = Buffer.from(JSON.stringify(o))
    const head = p.length < 126 ? Buffer.from([0x81, p.length]) : Buffer.from([0x81, 126, p.length >> 8, p.length & 255])
    sock?.write(Buffer.concat([head, p]))
  }
  const event = (eventType, eventData) => send({ op: 5, d: { eventType, eventIntent: 64, eventData } })
  const onMsg = (m) => {
    if (m.op === 1) return send({ op: 2, d: { negotiatedRpcVersion: 1 } })
    if (m.op !== 6) return
    const type = m.d.requestType
    const data = m.d.requestData ?? {}
    requests.push(data && Object.keys(data).length ? `${type} ${JSON.stringify(data)}` : type)
    const ok = (responseData = {}) => send({ op: 7, d: { requestType: type, requestId: m.d.requestId, requestStatus: { result: true, code: 100 }, responseData } })
    switch (type) {
      case 'GetVersion': return ok({ obsVersion: '30.2.0' })
      case 'GetStreamStatus': return ok({ outputActive: st.streaming, outputSkippedFrames: 0, outputTotalFrames: 0 })
      case 'GetRecordStatus': return ok({ outputActive: st.recording })
      case 'GetCurrentProgramScene': return ok({ currentProgramSceneName: st.scene })
      case 'GetSceneList': return ok({ currentProgramSceneName: st.scene, scenes: [...scenes].reverse().map((sceneName, i) => ({ sceneName, sceneIndex: i })) })
      case 'GetSceneTransitionList': return ok({ currentSceneTransitionName: st.transition, transitions: [{ transitionName: 'Corte' }, { transitionName: 'Desvanecer' }] })
      case 'SetCurrentProgramScene': st.scene = data.sceneName; ok(); return event('CurrentProgramSceneChanged', { sceneName: st.scene })
      case 'SetCurrentSceneTransition': st.transition = data.transitionName; return ok()
      case 'SetCurrentSceneTransitionDuration': st.duration = data.transitionDuration; return ok()
      case 'StartRecord': st.recording = true; ok(); return event('RecordStateChanged', { outputActive: true, outputState: 'OBS_WEBSOCKET_OUTPUT_STARTED' })
      case 'StopRecord': st.recording = false; ok(); return event('RecordStateChanged', { outputActive: false, outputState: 'OBS_WEBSOCKET_OUTPUT_STOPPED' })
      case 'StopStream': st.streaming = false; ok(); return event('StreamStateChanged', { outputActive: false, outputState: 'OBS_WEBSOCKET_OUTPUT_STOPPED' })
      default: return ok()
    }
  }
  const server = createServer()
  server.on('upgrade', (req, s) => {
    const accept = createHash('sha1').update(req.headers['sec-websocket-key'] + '258EAFA5-E914-47DA-95CA-C5AB0DC85B11').digest('base64')
    s.write(`HTTP/1.1 101 Switching Protocols\r\nUpgrade: websocket\r\nConnection: Upgrade\r\nSec-WebSocket-Accept: ${accept}\r\nSec-WebSocket-Protocol: obswebsocket.json\r\n\r\n`)
    sock = s
    buf = Buffer.alloc(0)
    s.on('error', () => {})
    s.on('data', (d) => {
      buf = Buffer.concat([buf, d])
      while (buf.length >= 2) {
        const op = buf[0] & 15
        let len = buf[1] & 127
        let off = 2
        if (len === 126) { len = buf.readUInt16BE(2); off = 4 }
        if (buf.length < off + 4 + len) return
        const mask = buf.subarray(off, off + 4)
        const data = Buffer.from(buf.subarray(off + 4, off + 4 + len)).map((b, i) => b ^ mask[i % 4])
        buf = buf.subarray(off + 4 + len)
        if (op === 8) return void s.end()
        if (op === 1) onMsg(JSON.parse(data.toString()))
      }
    })
    send({ op: 0, d: { obsWebSocketVersion: '5.5.0', rpcVersion: 1 } })
  })
  return new Promise((r) => server.listen(0, '127.0.0.1', () => r({ port: server.address().port, st, requests, event, close: () => { sock?.destroy(); server.close() } })))
}

export default async ({ page, inv }) => {
  const obs = await startFakeObs()
  globalThis.fakeObs = obs
  await inv('settings:update', { obs: { enabled: true, port: obs.port } })
  await page.reload()
  await page.waitForSelector('.app', { timeout: 30000 })
  await page.waitForFunction(() => document.querySelector('.st-obs.on'), null, { timeout: 15000 })
  console.log(`OBS falso en el puerto ${obs.port}: GOD'S FAM conectado (indicador de la barra de estado encendido)`)
  process.on('exit', () => {
    console.log('Peticiones que recibió OBS:')
    for (const r of obs.requests) if (!/^Get(Version|StreamStatus|RecordStatus|CurrentProgramScene)$/.test(r)) console.log('  ' + r)
    console.log('Estado final de OBS:', JSON.stringify(obs.st))
  })
}
