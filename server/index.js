import http from 'http'
import path from 'path'
import { fileURLToPath } from 'url'
import express from 'express'
import { getLocalIP, generateToken, printPairingInfo } from './pairing.js'
import { createWSServer } from './connection.js'
import { createInputHandler } from './platform/index.js'
import { loadConfig } from './config.js'

const PORT = 3847
const DEV = process.env.NODE_ENV !== 'production'
const __dirname = path.dirname(fileURLToPath(import.meta.url))

const app = express()
const token = generateToken()
const localIP = getLocalIP()
const pairingURL = `http://${localIP}:${PORT}/?token=${token}`

// Serve client files — raw source in dev (no build step needed), built dist in production
const clientDir = DEV
  ? path.join(__dirname, '../client')
  : path.join(__dirname, '../dist')

app.use(express.static(clientDir))

// SPA fallback: let the client handle routing
app.get('*', (_req, res) => {
  res.sendFile(path.join(clientDir, 'index.html'))
})

const server = http.createServer(app)
const onInput = await createInputHandler()
const config = loadConfig()
console.log(`[config] ${config.shortcuts.length} shortcut(s), mouse×${config.mouseSensitivity}, scroll×${config.scrollSensitivity}`)
createWSServer(server, token, onInput, config)

server.listen(PORT, '0.0.0.0', async () => {
  console.log(`\nMobile Remote — ${DEV ? 'dev' : 'production'} — port ${PORT}`)
  await printPairingInfo(pairingURL)
})
