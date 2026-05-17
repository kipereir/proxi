import { execFile } from 'child_process'
import { promisify } from 'util'

const exec = promisify(execFile)

// XKB key names understood by wtype -k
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

export async function handleInput(msg) {
  try {
    switch (msg.type) {
      case 'mousemove':
        // ydotool mousemove is relative by default (uses REL_X/REL_Y uinput events)
        await exec('ydotool', ['mousemove', '-x', String(msg.dx), '-y', String(msg.dy)])
        break

      case 'scroll': {
        // REL_WHEEL: positive = scroll down, negative = scroll up
        // Divisor controls scroll sensitivity — tune to taste
        const steps = Math.max(1, Math.round(Math.abs(msg.dy) / 20))
        // ydotool scroll (>=1.0): horizontal axis first, vertical second
        // Negative vertical = scroll up, positive = scroll down (natural)
        const vert = msg.dy > 0 ? steps : -steps
        await exec('ydotool', ['scroll', '--', '0', String(vert)])
        break
      }

      case 'click':
        // ydotool button codes: 1 = left, 3 = right
        await exec('ydotool', ['click', msg.button === 'right' ? '3' : '1'])
        break

      case 'key': {
        const xkb = KEY_MAP[msg.key]
        if (xkb) {
          // Special key: use wtype -k with XKB name
          await exec('wtype', ['-k', xkb])
        } else {
          // Regular text: pass via -- to avoid wtype interpreting leading dashes
          await exec('wtype', ['--', msg.key])
        }
        break
      }
    }
  } catch (err) {
    console.error('[wayland] input error:', err.message)
  }
}
