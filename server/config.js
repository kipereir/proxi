import { readFileSync, existsSync, mkdirSync, writeFileSync } from 'fs'
import { exec } from 'child_process'
import { load } from 'js-yaml'
import path from 'path'
import { fileURLToPath } from 'url'
import os from 'os'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const BUNDLED_CONFIG = path.join(__dirname, 'config.yaml')

export function resolveConfigDir(electronApp = null) {
  if (electronApp) return electronApp.getPath('userData')
  switch (process.platform) {
    case 'win32':  return path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), 'Proxi')
    case 'darwin': return path.join(os.homedir(), 'Library', 'Application Support', 'Proxi')
    default:       return path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'proxi')
  }
}

export function loadConfig(configDir) {
  const configFile = path.join(configDir, 'config.yaml')

  if (!existsSync(configFile)) {
    try {
      mkdirSync(configDir, { recursive: true })
      // Use read+write rather than copyFileSync so it works when source is inside an asar
      writeFileSync(configFile, readFileSync(BUNDLED_CONFIG, 'utf8'))
      console.log(`[config] created ${configFile}`)
    } catch (err) {
      console.warn('[config] could not seed config file:', err.message)
    }
  }

  if (!existsSync(configFile)) {
    console.warn('[config] config.yaml not found — using defaults')
    return { shortcuts: [], mouseSensitivity: 1, scrollSensitivity: 1 }
  }

  try {
    const data = load(readFileSync(configFile, 'utf8')) ?? {}
    return {
      shortcuts:         Array.isArray(data.shortcuts) ? data.shortcuts : [],
      mouseSensitivity:  data.mouseSensitivity ?? 1,
      scrollSensitivity: data.scrollSensitivity ?? 1,
      ip: data.ip ?? null,
    }
  } catch (err) {
    console.error('[config] failed to parse config.yaml:', err.message)
    return { shortcuts: [], mouseSensitivity: 1, scrollSensitivity: 1 }
  }
}

export function executeShortcut(shortcut) {
  if (!shortcut?.target) return
  exec(shortcut.target, (err) => {
    if (err) console.error(`[shortcut] "${shortcut.target}" failed:`, err.message)
  })
}
