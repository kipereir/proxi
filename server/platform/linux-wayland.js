import { execFile } from 'child_process'
import { promisify } from 'util'

const exec = promisify(execFile)

const KEY_MAP = {
  Backspace:  'BackSpace',
  Delete:     'Delete',
  Enter:      'Return',
  Tab:        'Tab',
  Escape:     'Escape',
  ArrowUp:    'Up',
  ArrowDown:  'Down',
  ArrowLeft:  'Left',
  ArrowRight: 'Right',
  Home:       'Home',
  End:        'End',
  PageUp:     'Page_Up',
  PageDown:   'Page_Down',
}

// wtype modifier names for -M / -m flags
const WTYPE_MOD = {
  ctrl:  'ctrl',
  alt:   'alt',
  shift: 'shift',
  win:   'super',
  meta:  'super',
}

function buildWtypeArgs(key, modifiers = []) {
  const mods = modifiers.map(m => WTYPE_MOD[m]).filter(Boolean)
  const xkb = KEY_MAP[key]
  const args = []

  // Press modifiers
  mods.forEach(m => args.push('-M', m))

  if (xkb) {
    // Special key (Enter, Tab, arrows, …)
    args.push('-k', xkb)
  } else if (key.length === 1) {
    // Single character — -k with the char as XKB name works for a-z, 0-9, punctuation
    args.push('-k', key)
  } else {
    // Multi-char string (rare with modifiers) — pass as literal text
    args.push('--', key)
  }

  // Release modifiers in reverse order
  ;[...mods].reverse().forEach(m => args.push('-m', m))
  return args
}

export async function handleInput(msg) {
  try {
    switch (msg.type) {
      case 'mousemove':
        await exec('ydotool', ['mousemove', '-x', String(msg.dx), '-y', String(msg.dy)])
        break

      case 'scroll': {
        const steps = Math.max(1, Math.round(Math.abs(msg.dy) / 20))
        const vert = msg.dy > 0 ? steps : -steps
        await exec('ydotool', ['scroll', '--', '0', String(vert)])
        break
      }

      case 'click':
        await exec('ydotool', ['click', msg.button === 'right' ? '3' : '1'])
        break

      case 'dblclick':
        await exec('ydotool', ['click', '1'])
        await exec('ydotool', ['click', '1'])
        break

      case 'mousedown':
        // ydotool has no button-hold command; drag requires compositor-specific tooling.
        // On wlroots compositors (Sway/Hyprland) you can replace this with:
        //   wlrctl pointer button BTN_LEFT pressed
        console.warn('[wayland] drag (mousedown) not supported by ydotool — no-op')
        break

      case 'mouseup':
        // Counterpart to mousedown stub above
        break

      case 'key':
        await exec('wtype', buildWtypeArgs(msg.key, msg.modifiers))
        break
    }
  } catch (err) {
    console.error('[wayland] input error:', err.message)
  }
}
