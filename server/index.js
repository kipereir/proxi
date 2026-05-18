import http from 'http'
import path from 'path'
import { fileURLToPath } from 'url'
import { watch, readFileSync } from 'fs'
import express from 'express'
import qrcode from 'qrcode'
import { getLocalIP, generateToken, printPairingInfo } from './pairing.js'
import { createWSServer } from './connection.js'
import { createInputHandler } from './platform/index.js'
import { loadConfig, resolveConfigDir } from './config.js'

const PORT = 3847
let DEV = process.env.NODE_ENV !== 'production'
const __dirname = path.dirname(fileURLToPath(import.meta.url))
const { name: appName } = JSON.parse(readFileSync(path.join(__dirname, '../package.json'), 'utf8'))
const args = process.argv.slice(2)
const GUI = !args.includes('--no-gui')

// Re-launch under Electron for the QR window. process.versions.electron is set when
// we're already the Electron main process, so this only fires once.
if (GUI && !process.versions.electron) {
  try {
    const { default: electronBin } = await import('electron')
    const { spawn } = await import('child_process')
    const child = spawn(electronBin, [path.join(__dirname, 'electron.cjs'), ...args], { stdio: 'inherit' })
    child.on('error', err => { console.error('[gui] failed to start Electron:', err.message); process.exit(1) })
    child.on('exit', code => process.exit(code ?? 0))
    // Block the rest of this module — parent is just a launcher that keeps stdio open.
    await new Promise(() => {})
  } catch {
    console.warn('[gui] electron not found — running headless (install electron or pass --no-gui)')
  }
}

// Subscribe to whenReady() immediately so Electron can progress its startup in parallel
// with the server work below. Calling it late (after awaits) can cause it to never resolve.
let electronReadyPromise = null
let ElectronApp = null
let ElectronBrowserWindow = null
if (process.versions.electron) {
  const { app, BrowserWindow } = await import('electron')
  ElectronApp = app
  ElectronBrowserWindow = BrowserWindow
  // When launched via a bare electron binary (e.g. nix run), the app path is the
  // server/ directory, which has no package.json, so app.getName() defaults to
  // "Electron". Set it explicitly so getPath('userData') resolves correctly.
  app.setName(appName)

  if (!ElectronApp.requestSingleInstanceLock()) {
    console.log('[electron] another instance is already running')
    ElectronApp.quit()
    process.exit(0)
  }

  // Packaged apps are always production regardless of NODE_ENV
  if (ElectronApp.isPackaged) DEV = false

  electronReadyPromise = app.whenReady()
  app.on('window-all-closed', () => {process.exit(0)})
}

const configDir = resolveConfigDir(ElectronApp)
const app = express()
const token = generateToken()
const localIP = loadConfig(configDir).ip ?? getLocalIP()
const pairingURL = `http://${localIP}:${PORT}/?token=${token}`

// In a packaged Electron app files live inside app.asar, which express can't serve via
// range-based createReadStream. Remap to the asarUnpack shadow directory.
const clientDir = (DEV
  ? path.join(__dirname, '../client')
  : path.join(__dirname, '../dist')
).replace(/app\.asar(?!\.unpacked)/, 'app.asar.unpacked')

// Pairing window served to the Electron BrowserWindow
app.get('/pairing-window', async (_req, res) => {
  const qrDataUrl = await qrcode.toDataURL(pairingURL, { width: 280, margin: 1 })
  res.send(`<!doctype html>
<html>
<head>
  <meta charset="utf-8">
  <title>Proxi</title>
  <style>
    * { box-sizing: border-box; margin: 0; padding: 0 }
    body {
      font-family: system-ui, sans-serif;
      background: #1a1a1a;
      color: #f0f0f0;
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      height: 100vh;
      gap: 16px;
      -webkit-app-region: drag;
      user-select: none;
    }
    img { border-radius: 12px; display: block }
    h2 { font-size: 16px; font-weight: 600 }
    p { font-size: 13px; color: #aaa }
    .url { font-size: 11px; color: #666; word-break: break-all; text-align: center; max-width: 320px }
    button {
      background: #2a2a2a; border: 1px solid #444; color: #aaa;
      font-size: 12px; padding: 6px 14px; border-radius: 6px; cursor: pointer;
      -webkit-app-region: no-drag;
    }
    button:hover { background: #333; color: #f0f0f0; border-color: #666 }
  </style>
</head>
<body>
  <h2>Proxi</h2>
  <img src="${qrDataUrl}" width="280" height="280" alt="QR code">
  <p>Scan to connect</p>
  <div class="url">${pairingURL}</div>
  <button onclick="fetch('/open-config',{method:'POST'})">Edit Config</button>
</body>
</html>`)
})

app.post('/open-config', async (_req, res) => {
  const configFile = path.join(configDir, 'config.yaml')
  const { execFile } = await import('child_process')
  const [cmd, ...cmdArgs] = process.platform === 'win32'
    ? ['cmd', '/c', 'start', '', configFile]
    : process.platform === 'darwin'
    ? ['open', configFile]
    : ['xdg-open', configFile]
  execFile(cmd, cmdArgs, err => {
    if (err) {
      console.warn('[config] opener failed:', err.message)
      if (process.versions.electron)
        import('electron').then(({ shell }) => shell.showItemInFolder(configFile))
    }
  })
  res.sendStatus(204)
})

app.use(express.static(clientDir))
app.get('*', (_req, res) => res.sendFile(path.join(clientDir, 'index.html')))

const server = http.createServer(app)
const onInput = await createInputHandler()
const config = loadConfig(configDir)
console.log(`[config] ${config.shortcuts.length} shortcut(s), mouse×${config.mouseSensitivity}, scroll×${config.scrollSensitivity}`)

let electronWin = null

const wsServer = createWSServer(server, token, onInput, config, {
  onConnect: () => {
    if (electronWin && !electronWin.isDestroyed()) electronWin.minimize()
  },
})

await new Promise((resolve, reject) => {
  server.once('error', reject)
  server.listen(PORT, '0.0.0.0', resolve)
}).catch(err => {
  if (err.code === 'EADDRINUSE') {
    console.error(`[server] port ${PORT} already in use — is Proxi already running?`)
  } else {
    console.error('[server] failed to start:', err.message)
  }
  process.exit(1)
})

console.log(`\nProxi — ${DEV ? 'dev' : 'production'} — port ${PORT}`)
await printPairingInfo(pairingURL)

// Watch the config directory so atomic-write editors (write+rename) are detected reliably
let reloadDebounce = null
watch(configDir, { persistent: false }, (_, filename) => {
  if (filename && filename !== 'config.yaml') return
  clearTimeout(reloadDebounce)
  reloadDebounce = setTimeout(() => {
    const newConfig = loadConfig(configDir)
    wsServer.updateConfig(newConfig)
    console.log(`[config] reloaded — ${newConfig.shortcuts.length} shortcut(s), mouse×${newConfig.mouseSensitivity}, scroll×${newConfig.scrollSensitivity}`)
  }, 200)
})

if (electronReadyPromise && GUI) {
  await electronReadyPromise

  electronWin = new ElectronBrowserWindow({
    width: 380,
    height: 480,
    resizable: false,
    title: 'Proxi Connect',
    autoHideMenuBar: true,
    webPreferences: { nodeIntegration: false, contextIsolation: true },
  })

  electronWin.loadURL(`http://127.0.0.1:${PORT}/pairing-window`)
}
