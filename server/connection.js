import { WebSocketServer } from 'ws'
import { executeShortcut } from './config.js'

export function createWSServer(httpServer, token, onInput = () => {}, config = {}, { onConnect } = {}) {
  let { shortcuts = [], mouseSensitivity = 1, scrollSensitivity = 1 } = config
  const wss = new WebSocketServer({ server: httpServer, path: '/ws' })
  let activeSocket = null

  wss.on('connection', (ws, req) => {
    const params = new URL(req.url, 'http://localhost').searchParams

    if (params.get('token') !== token) {
      ws.close(4001, 'invalid token')
      return
    }

    if (activeSocket?.readyState === activeSocket?.OPEN) {
      activeSocket?.close(4002, 'replaced by new connection')
    }
    activeSocket = ws
    onConnect?.()

    console.log('[ws] mobile connected')
    ws.send(JSON.stringify({ type: 'hello', shortcuts }))

    ws.on('message', (raw) => {
      let msg
      try { msg = JSON.parse(raw) } catch { return }

      // Apply sensitivity multipliers before forwarding
      if (msg.type === 'mousemove') {
        msg = { ...msg, dx: Math.round(msg.dx * mouseSensitivity), dy: Math.round(msg.dy * mouseSensitivity) }
      } else if (msg.type === 'scroll') {
        msg = { ...msg, dx: Math.round(msg.dx * scrollSensitivity), dy: Math.round(msg.dy * scrollSensitivity) }
      }

      logInput(msg)

      if (msg.type === 'shortcut') {
        const sc = shortcuts[msg.index]
        console.log(`[shortcut] "${sc?.title}" → ${sc?.target}`)
        executeShortcut(sc)
      } else {
        onInput(msg)
      }
    })

    ws.on('close', (code) => {
      console.log(`[ws] disconnected (${code})`)
      if (activeSocket === ws) {
        activeSocket = null
        // Release any held mouse button in case drag was active when connection dropped
        onInput({ type: 'mouseup', button: 'left' })
      }
    })

    ws.on('error', (err) => console.error('[ws] error:', err.message))
  })

  function logInput(msg) {
    switch (msg.type) {
      case 'mousemove':
        process.stdout.write(`\r[mouse]    dx=${String(msg.dx).padStart(4)}  dy=${String(msg.dy).padStart(4)}   `)
        break
      case 'scroll':
        process.stdout.write(`\r[scroll]   dx=${String(msg.dx).padStart(4)}  dy=${String(msg.dy).padStart(4)}   `)
        break
      case 'click':
        process.stdout.write('\n')
        console.log(`[click]    ${msg.button}`)
        break
      case 'dblclick':
        process.stdout.write('\n')
        console.log(`[click]    ${msg.button} (double)`)
        break
      case 'mousedown':
        process.stdout.write('\n')
        console.log('[drag]     start')
        break
      case 'mouseup':
        process.stdout.write('\n')
        console.log('[drag]     end')
        break
      case 'key': {
        process.stdout.write('\n')
        const mods = msg.modifiers?.length ? ` [${msg.modifiers.join('+')}]` : ''
        console.log(`[key]      ${JSON.stringify(msg.key)}${mods}`)
        break
      }
      case 'shortcut':
        break  // logged after this switch, before execution
      default:
        process.stdout.write('\n')
        console.log('[ws] unknown:', msg)
    }
  }

  function send(obj) {
    if (activeSocket && activeSocket.readyState === activeSocket.OPEN) {
      activeSocket.send(JSON.stringify(obj))
    }
  }

  function updateConfig(newConfig) {
    shortcuts         = Array.isArray(newConfig.shortcuts) ? newConfig.shortcuts : shortcuts
    mouseSensitivity  = newConfig.mouseSensitivity  ?? mouseSensitivity
    scrollSensitivity = newConfig.scrollSensitivity ?? scrollSensitivity
    send({ type: 'hello', shortcuts })
  }

  return { send, updateConfig }
}
