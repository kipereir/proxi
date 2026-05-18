export function initShortcuts(bar, shortcuts, send) {
  while (bar.firstChild) {
    bar.removeChild(bar.lastChild)
  }

  if (!shortcuts?.length) {
    bar.hidden = true
    return
  }

  shortcuts.forEach((sc, index) => {
    const btn = document.createElement('button')
    btn.textContent = sc.title
    btn.style.setProperty('--sc-color', sc.color ?? '#444')
    btn.addEventListener('click', () => send({ type: 'shortcut', index }))
    bar.appendChild(btn)
  })
}
