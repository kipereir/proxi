import { mouse, keyboard, Point, Key, Button } from '@nut-tree-fork/nut-js'

mouse.config.mouseSpeed = 10_000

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

// Single-character → Key enum, needed for modifier combos (e.g. Ctrl+C requires Key.C)
const CHAR_KEY = {
  ...Object.fromEntries('abcdefghijklmnopqrstuvwxyz'.split('').map(c => [c, Key[c.toUpperCase()]])),
  ...Object.fromEntries('ABCDEFGHIJKLMNOPQRSTUVWXYZ'.split('').map(c => [c, Key[c]])),
  ...Object.fromEntries('0123456789'.split('').map(c => [c, Key[`Num${c}`]])),
}

const MOD_KEY = {
  ctrl:  Key.LeftControl,
  alt:   Key.LeftAlt,
  shift: Key.LeftShift,
  win:   Key.LeftSuper,
  meta:  Key.LeftSuper,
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
        const amount = Math.max(1, Math.round(Math.abs(msg.dy) / 8))
        if (msg.dy > 0) await mouse.scrollDown(amount)
        else if (msg.dy < 0) await mouse.scrollUp(amount)
        const hAmount = Math.max(1, Math.round(Math.abs(msg.dx) / 8))
        if (msg.dx > 0) await mouse.scrollRight(hAmount)
        else if (msg.dx < 0) await mouse.scrollLeft(hAmount)
        break
      }
      case 'click': {
        await mouse.click(msg.button === 'right' ? Button.RIGHT : Button.LEFT)
        break
      }
      case 'dblclick': {
        await mouse.doubleClick(msg.button === 'right' ? Button.RIGHT : Button.LEFT)
        break
      }
      case 'mousedown': {
        await mouse.pressButton(Button.LEFT)
        break
      }
      case 'mouseup': {
        await mouse.releaseButton(Button.LEFT)
        break
      }
      case 'key': {
        const mods = (msg.modifiers ?? []).map(m => MOD_KEY[m]).filter(Boolean)
        const specialKey = KEY_MAP[msg.key]
        const charKey = CHAR_KEY[msg.key]

        // Uppercase letter typed via mobile keyboard shift (not via the Shift modifier button)
        // — nut.js Key.A pressed without Shift produces lowercase, so inject Shift here.
        const isUppercase = charKey !== undefined && msg.key.length === 1 &&
          msg.key >= 'A' && msg.key <= 'Z' && !msg.modifiers?.includes('shift')
        const allMods = isUppercase ? [...mods, Key.LeftShift] : mods

        if (allMods.length) await keyboard.pressKey(...allMods)

        if (specialKey !== undefined) {
          await keyboard.pressKey(specialKey)
          await keyboard.releaseKey(specialKey)
        } else if (charKey !== undefined) {
          await keyboard.pressKey(charKey)
          await keyboard.releaseKey(charKey)
        } else {
          await keyboard.type(msg.key)
        }

        // Release modifiers in reverse order (innermost first)
        if (allMods.length) await keyboard.releaseKey(...[...allMods].reverse())
        break
      }
    }
  } catch (err) {
    console.error('[windows] input error:', err.message)
  }
}
