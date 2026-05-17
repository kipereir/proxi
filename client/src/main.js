const dot = document.getElementById('status-dot')
const text = document.getElementById('status-text')

function setStatus(state, label) {
  dot.className = state
  text.textContent = label
}

const token = new URLSearchParams(location.search).get('token')

if (!token) {
  setStatus('error', 'No token — scan the QR code from the host app')
} else {
  connect()
}

function connect() {
  setStatus('connecting', 'Connecting…')

  const ws = new WebSocket(`ws://${location.host}/ws?token=${token}`)

  ws.addEventListener('open', () => {
    setStatus('connecting', 'Authenticating…')
  })

  ws.addEventListener('message', (e) => {
    const msg = JSON.parse(e.data)
    if (msg.type === 'hello') {
      setStatus('connected', 'Connected')
    }
  })

  ws.addEventListener('close', (e) => {
    if (e.code === 4001) {
      setStatus('error', 'Invalid token — rescan the QR code')
    } else {
      setStatus('error', 'Disconnected — retrying…')
      setTimeout(connect, 3000)
    }
  })

  ws.addEventListener('error', () => {
    // close event fires immediately after, handles the UI update
  })
}
