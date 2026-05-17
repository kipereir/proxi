import { readFileSync, existsSync } from 'fs'
import { exec } from 'child_process'
import { load } from 'js-yaml'
import path from 'path'
import { fileURLToPath } from 'url'

const SHORTCUTS_FILE = path.join(path.dirname(fileURLToPath(import.meta.url)), 'shortcuts.yaml')

export function loadShortcuts() {
  if (!existsSync(SHORTCUTS_FILE)) return []
  try {
    const data = load(readFileSync(SHORTCUTS_FILE, 'utf8'))
    return Array.isArray(data?.shortcuts) ? data.shortcuts : []
  } catch (err) {
    console.error('[shortcuts] failed to parse shortcuts.yaml:', err.message)
    return []
  }
}

export function executeShortcut(shortcut) {
  if (!shortcut?.target) return
  exec(shortcut.target, (err) => {
    if (err) console.error(`[shortcuts] "${shortcut.target}" failed:`, err.message)
  })
}
