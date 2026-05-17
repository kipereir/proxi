import { exec } from 'child_process'
import { promisify } from 'util'

const run = promisify(exec)

// TODO: implement ydotool-based input injection
export async function handleInput(msg) {
  console.warn('[wayland] input injection not yet implemented:', msg.type)
}
