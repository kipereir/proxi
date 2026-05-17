import { mouse, keyboard, Point, Key, Button } from '@nut-tree-fork/nut-js'

// Disable nut.js's built-in mouse move animation — we want instant positioning
mouse.config.mouseSpeed = 10_000

// Server-side cursor position cache — avoids a getPosition() round-trip on every delta
let pos = null

async function syncPosition() {
  if (pos) return
  const p = await mouse.getPosition()
  pos = { x: p.x, y: p.y }
}

const KEY_MAP = {
  Backspace:  Key.Backspace,
  Delete:     Key.Delete,
  Enter:      Key.Return,
  Tab:        Key.Tab,
  Escape:     Key.Escape,
  ArrowUp:    Key.Up,
  ArrowDown:  Key.Down,
  ArrowLeft:  Key.Left,
  ArrowRight: Key.Right,
  Home:       Key.Home,
  End:        Key.End,
  PageUp:     Key.PageUp,
  PageDown:   Key.PageDown,
}

export async function handleInput(msg) {
  try {
    switch (msg.type) {
      case 'mousemove': {
        await syncPosition()
        pos.x += msg.dx
        pos.y += msg.dy
        await mouse.setPosition(new Point(pos.x, pos.y))
        break
      }
      case 'scroll': {
        // dy > 0 means fingers moved down → scroll content down (natural scrolling)
        const amount = Math.max(1, Math.round(Math.abs(msg.dy) / 8))
        if (msg.dy > 0) await mouse.scrollDown(amount)
        else if (msg.dy < 0) await mouse.scrollUp(amount)
        if (msg.dx > 0) await mouse.scrollRight(Math.max(1, Math.round(Math.abs(msg.dx) / 8)))
        else if (msg.dx < 0) await mouse.scrollLeft(Math.max(1, Math.round(Math.abs(msg.dx) / 8)))
        break
      }
      case 'click': {
        await mouse.click(msg.button === 'right' ? Button.RIGHT : Button.LEFT)
        break
      }
      case 'key': {
        const mapped = KEY_MAP[msg.key]
        if (mapped !== undefined) {
          await keyboard.pressKey(mapped)
          await keyboard.releaseKey(mapped)
        } else {
          await keyboard.type(msg.key)
        }
        break
      }
    }
  } catch (err) {
    console.error('[windows] input error:', err.message)
  }
}
