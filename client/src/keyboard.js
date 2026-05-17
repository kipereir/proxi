const SPECIAL_KEYS = new Set([
  'Backspace', 'Delete', 'Enter', 'Tab', 'Escape',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight',
  'Home', 'End', 'PageUp', 'PageDown',
])

export function initKeyboard(input, send, consumeModifiers) {
  input.addEventListener('keydown', (e) => {
    if (SPECIAL_KEYS.has(e.key)) {
      e.preventDefault()
      send({ type: 'key', key: e.key, modifiers: consumeModifiers() })
    }
  })

  input.addEventListener('input', (e) => {
    if (e.data) {
      send({ type: 'key', key: e.data, modifiers: consumeModifiers() })
    }
    input.value = ''
  })
}
