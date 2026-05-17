import { readFileSync, existsSync } from 'fs'
import { exec } from 'child_process'
import { load } from 'js-yaml'
import path from 'path'
import { fileURLToPath } from 'url'

const CONFIG_FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'config.yaml')

export function loadConfig() {
  if (!existsSync(CONFIG_FILE)) {
    console.warn('[config] config.yaml not found — using defaults')
    return { shortcuts: [], mouseSensitivity: 1, scrollSensitivity: 1 }
  }
  try {
    const data = load(readFileSync(CONFIG_FILE, 'utf8')) ?? {}
    return {
      shortcuts:        Array.isArray(data.shortcuts) ? data.shortcuts : [],
      mouseSensitivity: data.mouseSensitivity ?? 1,
      scrollSensitivity: data.scrollSensitivity ?? 1,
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
