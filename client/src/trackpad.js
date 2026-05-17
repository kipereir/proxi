const LONG_PRESS_MS  = 450   // hold duration before drag activates
const LONG_PRESS_PX  = 8    // movement budget before long-press is cancelled
const DOUBLE_TAP_MS  = 300  // max gap between two taps for double-click
const DOUBLE_TAP_PX  = 30   // max distance between the two taps

export function initTrackpad(el, send) {
  const label = el.querySelector('#trackpad-label')

  const pointers  = new Map()   // pointerId → {x, y}
  let primaryId   = null
  let tapFingers  = 0           // max concurrent fingers in this gesture
  let tapMoved    = false
  let tapTime     = 0

  // Double-tap tracking
  let lastTapTime = 0
  let lastTapX    = 0
  let lastTapY    = 0

  // Drag state
  let dragTimer   = null
  let isDragging  = false
  let totalMovement = 0         // accumulated movement to cancel long-press

  function startDrag() {
    isDragging = true
    el.classList.add('drag-active')
    label.textContent = 'drag active — tap to release'
    send({ type: 'mousedown', button: 'left' })
  }

  function endDrag() {
    isDragging = false
    el.classList.remove('drag-active')
    label.textContent = 'trackpad'
    send({ type: 'mouseup', button: 'left' })
  }

  el.addEventListener('pointerdown', (e) => {
    e.preventDefault()
    el.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })
    tapFingers = Math.max(tapFingers, pointers.size)

    if (primaryId === null) {
      primaryId     = e.pointerId
      tapMoved      = false
      tapTime       = Date.now()
      totalMovement = 0

      // Start long-press timer (single finger only)
      dragTimer = setTimeout(() => {
        if (!isDragging && pointers.size === 1) startDrag()
      }, LONG_PRESS_MS)
    }
  })

  el.addEventListener('pointermove', (e) => {
    e.preventDefault()
    if (!pointers.has(e.pointerId)) return

    const prev = pointers.get(e.pointerId)
    const dx = e.clientX - prev.x
    const dy = e.clientY - prev.y
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY })

    if (e.pointerId !== primaryId) return
    if (dx === 0 && dy === 0) return

    if (Math.abs(dx) > 2 || Math.abs(dy) > 2) tapMoved = true

    // Cancel long-press if finger moves too much
    totalMovement += Math.abs(dx) + Math.abs(dy)
    if (totalMovement > LONG_PRESS_PX && dragTimer) {
      clearTimeout(dragTimer)
      dragTimer = null
    }

    const msg = { dx: Math.round(dx), dy: Math.round(dy) }
    send(pointers.size >= 2
      ? { type: 'scroll', ...msg }
      : { type: 'mousemove', ...msg })
  })

  el.addEventListener('pointerup', (e) => {
    e.preventDefault()
    clearTimeout(dragTimer)
    dragTimer = null

    const wasPrimary = e.pointerId === primaryId

    if (wasPrimary) {
      if (isDragging) {
        // Any tap while dragging releases the drag
        endDrag()
        pointers.delete(e.pointerId)
        primaryId  = pointers.size > 0 ? pointers.keys().next().value : null
        if (pointers.size === 0) tapFingers = 0
        return
      }

      if (!tapMoved && Date.now() - tapTime < 250) {
        if (tapFingers >= 2) {
          // Two-finger tap → right-click (no double-click variant needed)
          send({ type: 'click', button: 'right' })
        } else {
          // Single tap — check for double-tap
          const now = Date.now()
          const dist = Math.hypot(e.clientX - lastTapX, e.clientY - lastTapY)
          if (now - lastTapTime < DOUBLE_TAP_MS && dist < DOUBLE_TAP_PX) {
            send({ type: 'dblclick', button: 'left' })
            lastTapTime = 0   // reset so a third tap doesn't triple-fire
          } else {
            send({ type: 'click', button: 'left' })
            lastTapTime = now
            lastTapX = e.clientX
            lastTapY = e.clientY
          }
        }
        tapMoved = true   // prevent remaining fingers from re-firing
      }
    }

    pointers.delete(e.pointerId)
    if (wasPrimary) {
      primaryId = pointers.size > 0 ? pointers.keys().next().value : null
    }
    if (pointers.size === 0) tapFingers = 0
  })

  el.addEventListener('pointercancel', (e) => {
    clearTimeout(dragTimer)
    dragTimer = null
    if (isDragging) endDrag()
    pointers.delete(e.pointerId)
    if (e.pointerId === primaryId) {
      primaryId = pointers.size > 0 ? pointers.keys().next().value : null
    }
    if (pointers.size === 0) tapFingers = 0
  })
}
