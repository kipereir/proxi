import { platform } from 'os'

export async function createInputHandler() {
  const os = platform()
  const isWayland = !!process.env.WAYLAND_DISPLAY

  let mod
  if (os === 'win32') {
    console.log('[platform] Windows — using nut.js')
    mod = await import('./windows.js')
  } else if (os === 'linux' && isWayland) {
    console.log('[platform] Linux/Wayland — using ydotool')
    mod = await import('./linux-wayland.js')
  } else if (os === 'linux') {
    console.log('[platform] Linux/X11 — using nut.js')
    mod = await import('./linux-x11.js')
  } else if (os === 'darwin') {
    console.log('[platform] macOS — using nut.js')
    mod = await import('./darwin.js')
  } else {
    console.warn('[platform] unsupported OS — input injection disabled')
    return () => {}
  }

  if (typeof mod.init === 'function') await mod.init()
  return mod.handleInput
}
