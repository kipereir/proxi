import { initTrackpad } from './trackpad.js'
import { initKeyboard } from './keyboard.js'
import { initModifiers } from './modifiers.js'
import { initShortcuts } from './shortcuts.js'

const overlay  = document.getElementById('overlay')
const dot      = document.getElementById('status-dot')
const statusText = document.getElementById('status-text')

function setStatus(cls, label) {
  dot.className = cls
  statusText.textContent = label
}

const token = new URLSearchParams(location.search).get('token')

if (!token) {
  setStatus('error', 'No token — scan the QR code from the host app')
} else {
  connect()
}

function connect() {
  setStatus('', 'Connecting…')
  const ws = new WebSocket(`ws://${location.host}/ws?token=${token}`)

  function send(obj) {
    if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify(obj))
  }

  ws.addEventListener('open', () => setStatus('', 'Authenticating…'))

  ws.addEventListener('message', (e) => {
    const msg = JSON.parse(e.data)
    if (msg.type === 'hello') {
      setStatus('connected', 'Connected')
      overlay.classList.add('hidden')
      const consumeModifiers = initModifiers(document.getElementById('modifier-row'))
      initTrackpad(document.getElementById('trackpad'), send)
      initKeyboard(document.getElementById('text-input'), send, consumeModifiers)
      initShortcuts(document.getElementById('shortcut-bar'), msg.shortcuts, send)
    }
  })

  ws.addEventListener('close', (e) => {
    overlay.classList.remove('hidden')
    if (e.code === 4001) {
      setStatus('error', 'Invalid token — rescan the QR code')
    } else {
      setStatus('', 'Disconnected — retrying…')
      setTimeout(connect, 3000)
    }
  })

  ws.addEventListener('error', () => { /* close fires immediately after */ })
}
