import { WebSocketServer } from 'ws'

/**
 * Attaches a WebSocket server to an existing HTTP server.
 * Returns a send() helper for broadcasting to the active session.
 */
export function createWSServer(httpServer, token, onInput = () => {}) {
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' })
  let activeSocket = null

  wss.on('connection', (ws, req) => {
    const params = new URL(req.url, 'http://localhost').searchParams

    if (params.get('token') !== token) {
      ws.close(4001, 'invalid token')
      return
    }

    // Allow re-pairing: close any existing session cleanly
    if (activeSocket && activeSocket.readyState === activeSocket.OPEN) {
      activeSocket.close(4002, 'replaced by new connection')
    }
    activeSocket = ws

    console.log('[ws] mobile connected')
    ws.send(JSON.stringify({ type: 'hello' }))

    ws.on('message', (raw) => {
      let msg
      try { msg = JSON.parse(raw) } catch { return }
      logInput(msg)
      onInput(msg)
    })

    ws.on('close', (code) => {
      console.log(`[ws] disconnected (${code})`)
      if (activeSocket === ws) activeSocket = null
    })

    ws.on('error', (err) => console.error('[ws] error:', err.message))
  })

  function logInput(msg) {
    switch (msg.type) {
      case 'mousemove':
        process.stdout.write(`\r[mouse]  dx=${String(msg.dx).padStart(4)}  dy=${String(msg.dy).padStart(4)}   `)
        break
      case 'scroll':
        process.stdout.write(`\r[scroll] dx=${String(msg.dx).padStart(4)}  dy=${String(msg.dy).padStart(4)}   `)
        break
      case 'click':
        process.stdout.write('\n')
        console.log(`[click]  ${msg.button}`)
        break
      case 'key':
        process.stdout.write('\n')
        console.log(`[key]    ${JSON.stringify(msg.key)}`)
        break
      default:
        process.stdout.write('\n')
        console.log('[ws] unknown:', msg)
    }
  }

  function send(obj) {
    if (activeSocket?.readyState === activeSocket?.OPEN) {
      activeSocket.send(JSON.stringify(obj))
    }
  }

  return { send }
}
