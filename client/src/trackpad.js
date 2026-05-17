export function initTrackpad(el, send) {
  const pointers = new Map()   // pointerId → {x, y}
  let primaryId = null
  let tapFingers = 0           // max concurrent fingers in this gesture
  let tapMoved = false
  let tapTime = 0

  el.addEventListener('pointerdown', (e) => {
    e.preventDefault()
    el.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    tapFingers = Math.max(tapFingers, pointers.size)

    if (primaryId === null) {
      primaryId = e.pointerId
      tapMoved = false
      tapTime = Date.now()
    }
  })

  el.addEventListener('pointermove', (e) => {
    e.preventDefault()
    if (!pointers.has(e.pointerId)) return

    const prev = pointers.get(e.pointerId)
    const dx = e.clientX - prev.x
    const dy = e.clientY - prev.y
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })

    // Only the primary pointer drives movement; ignore secondary fingers
    if (e.pointerId !== primaryId) return
    if (dx === 0 && dy === 0) return
    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) tapMoved = true

    const msg = { dx: Math.round(dx), dy: Math.round(dy) }
    send(pointers.size >= 2
      ? { type: 'scroll', ...msg }
      : { type: 'mousemove', ...msg })
  })

  el.addEventListener('pointerup', (e) => {
    e.preventDefault()
    const wasPrimary = e.pointerId === primaryId

    if (wasPrimary && !tapMoved && Date.now() - tapTime < 250) {
      send({ type: 'click', button: tapFingers >= 2 ? 'right' : 'left' })
      tapMoved = true  // consumed — prevent remaining fingers lifting from re-firing
    }

    pointers.delete(e.pointerId)

    if (wasPrimary) {
      primaryId = pointers.size > 0 ? pointers.keys().next().value : null
    }
    if (pointers.size === 0) tapFingers = 0
  })

  el.addEventListener('pointercancel', (e) => {
    pointers.delete(e.pointerId)
    if (e.pointerId === primaryId) {
      primaryId = pointers.size > 0 ? pointers.keys().next().value : null
    }
    if (pointers.size === 0) tapFingers = 0
  })
}
