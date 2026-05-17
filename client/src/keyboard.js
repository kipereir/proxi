// Keys that must be captured before the browser modifies the input value
const SPECIAL_KEYS = new Set([
  'Backspace', 'Delete', 'Enter', 'Tab', 'Escape',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'Home', 'End', 'PageUp', 'PageDown',
])

export function initKeyboard(input, send) {
  // keydown fires before the input value changes — use it for special keys only
  input.addEventListener('keydown', (e) => {
    if (SPECIAL_KEYS.has(e.key)) {
      e.preventDefault()
      send({ type: 'key', key: e.key })
    }
  })

  // input event carries the actual typed character(s) via e.data,
  // which correctly handles iOS autocorrect, IME, and emoji
  input.addEventListener('input', (e) => {
    if (e.data) {
      send({ type: 'key', key: e.data })
    }
    // Keep the field empty so each character dispatches independently
    input.value = ''
  })
}
