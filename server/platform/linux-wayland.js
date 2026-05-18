import { execFile, execFileSync, spawn } from 'child_process'
import { promisify } from 'util'

const exec = promisify(execFile)

export async function init() {
  try {
    execFileSync('pgrep', ['-x', 'ydotoold'], { stdio: 'ignore' })
  } catch {
    console.log('[wayland] ydotoold not running — attempting to start...')
    const daemon = spawn('ydotoold', [], { detached: true, stdio: 'pipe' })
    daemon.unref()
    daemon.stderr?.once('data', d => {
      const msg = d.toString().trim()
      if (msg) console.warn('[wayland] ydotoold:', msg)
    })
    // Give the daemon time to bind its socket before the first ydotool call
    await new Promise(r => setTimeout(r, 300))
  }
}

// Linux input keycodes (input-event-codes.h KEY_* decimal values)
const NAMED_KEYS = {
  Backspace:  14,
  Delete:     111,
  Enter:      28,
  Tab:        15,
  Escape:     1,
  ArrowUp:    103,
  ArrowDown:  108,
  ArrowLeft:  105,
  ArrowRight: 106,
  Home:       102,
  End:        107,
  PageUp:     104,
  PageDown:   109,
  F1: 59,  F2: 60,  F3: 61,  F4: 62,  F5: 63,  F6: 64,
  F7: 65,  F8: 66,  F9: 67,  F10: 68, F11: 87, F12: 88,
}

// Character keycodes for letters/digits — needed when modifiers are present
const CHAR_KEYS = {
  a: 30, b: 48, c: 46, d: 32, e: 18, f: 33, g: 34, h: 35,
  i: 23, j: 36, k: 37, l: 38, m: 50, n: 49, o: 24, p: 25,
  q: 16, r: 19, s: 31, t: 20, u: 22, v: 47, w: 17, x: 45,
  y: 21, z: 44,
  '0': 11, '1': 2,  '2': 3,  '3': 4,  '4': 5,
  '5': 6,  '6': 7,  '7': 8,  '8': 9,  '9': 10,
}

const MOD_KEYS = {
  ctrl:  29,  // KEY_LEFTCTRL
  alt:   56,  // KEY_LEFTALT
  shift: 42,  // KEY_LEFTSHIFT
  win:   125, // KEY_LEFTMETA
  meta:  125,
}

// Build ydotool key token list: [mod:1 ...] key:1 key:0 [mod:0 ...]
function buildKeyTokens(key, modifiers = []) {
  const code = NAMED_KEYS[key] ?? CHAR_KEYS[key.toLowerCase()]
  if (code === undefined) return null
  const mods = modifiers.map(m => MOD_KEYS[m]).filter(Boolean)
  const tokens = []
  mods.forEach(c => tokens.push(`${c}:1`))
  tokens.push(`${code}:1`, `${code}:0`)
  ;[...mods].reverse().forEach(c => tokens.push(`${c}:0`))
  return tokens
}

export async function handleInput(msg) {
  try {
    switch (msg.type) {
      case 'mousemove':
        await exec('ydotool', ['mousemove', '-x', String(msg.dx), '-y', String(msg.dy)])
        break

      case 'scroll': {
        // ydotool has no scroll subcommand; KEY_SCROLLDOWN (178) / KEY_SCROLLUP (177)
        // are the closest mechanism. Support varies by compositor and application.
        const steps = Math.min(10, Math.max(1, Math.round(Math.abs(msg.dy) / 20)))
        const code = msg.dy > 0 ? 178 : 177  // SCROLLDOWN : SCROLLUP
        const tokens = []
        for (let i = 0; i < steps; i++) tokens.push(`${code}:1`, `${code}:0`)
        await exec('ydotool', ['key', ...tokens])
        break
      }

      case 'click':
        // 0xC0 = left click (down+up), 0xC1 = right click
        await exec('ydotool', ['click', msg.button === 'right' ? '0xC1' : '0xC0'])
        break

      case 'dblclick':
        await exec('ydotool', ['click', '-r', '2', '0xC0'])
        break

      case 'mousedown':
        // 0x40 = button down, ORed with button index: 0x40=left, 0x41=right
        await exec('ydotool', ['click', msg.button === 'right' ? '0x41' : '0x40'])
        break

      case 'mouseup':
        // 0x80 = button up: 0x80=left, 0x81=right
        await exec('ydotool', ['click', msg.button === 'right' ? '0x81' : '0x80'])
        break

      case 'key': {
        const modifiers = msg.modifiers ?? []
        const isNamed = msg.key.length > 1  // 'Enter', 'ArrowUp', etc.
        const hasMods  = modifiers.length > 0

        if (!isNamed && !hasMods) {
          // Plain character — ydotool type handles Unicode and case correctly
          await exec('ydotool', ['type', '--', msg.key])
        } else {
          const tokens = buildKeyTokens(msg.key, modifiers)
          if (tokens) {
            await exec('ydotool', ['key', ...tokens])
          } else {
            // Unknown keycode (symbol with modifier) — best-effort via type
            await exec('ydotool', ['type', '--', msg.key])
          }
        }
        break
      }
    }
  } catch (err) {
    console.error('[wayland] input error:', err.message)
  }
}
