/**
 * Renders modifier key buttons and returns a consumeModifiers() function.
 * consumeModifiers() returns the current active set as an array and clears it —
 * call it exactly once per key event so modifiers are one-shot.
 */
export function initModifiers(row) {
  const active = new Set()

  for (const btn of row.querySelectorAll('button[data-mod]')) {
    const mod = btn.dataset.mod
    btn.addEventListener('click', () => {
      if (active.has(mod)) {
        active.delete(mod)
        btn.classList.remove('active')
      } else {
        active.add(mod)
        btn.classList.add('active')
      }
    })
  }

  function consumeModifiers() {
    if (active.size === 0) return []
    const mods = [...active]
    active.clear()
    for (const btn of row.querySelectorAll('button.active')) {
      btn.classList.remove('active')
    }
    return mods
  }

  return consumeModifiers
}
