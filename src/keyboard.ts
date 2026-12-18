import { holdCrouch } from './input.ts'
import { enterFullscreen, notice } from './menu.ts'

export const holdKeys = new Set([
  'KeyW',
  'KeyS',
  'KeyA',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowRight',
  'ArrowLeft',
  ...holdCrouch,
  'ShiftLeft',
  'ShiftRight',
])
export const movementKeys = new Set([...holdKeys, 'KeyX', 'Space', 'KeyR', 'KeyV', 'KeyQ', 'Digit1', 'Digit2'])
// Capture only the keys used in play. Escape stays with the browser.
const bindings = [...movementKeys, 'KeyP', 'KeyH', 'KeyF', 'KeyM', 'Enter']
type KeyboardLock = { lock(codes: string[]): Promise<void>; unlock(): void }

/** Chrome routes reserved chords such as Ctrl+W to the page only with
 * Keyboard Lock in API fullscreen. Pointer Lock alone isn't sufficient. */
export class PlayKeyboard {
  private device = (navigator as Navigator & { keyboard?: KeyboardLock }).keyboard
  private ticket = 0
  private state: 'idle' | 'pending' | 'locked' = 'idle'
  private dismiss?: () => void
  get locked() {
    return this.state === 'locked' && !!document.fullscreenElement
  }

  async acquire() {
    if (this.locked || this.state === 'pending') return
    const ticket = ++this.ticket
    this.state = 'pending'
    try {
      if (!this.device?.lock) throw Error('Keyboard Lock unavailable')
      if (!document.fullscreenElement) await enterFullscreen()
      if (ticket !== this.ticket) return
      await this.device.lock(bindings)
      if (ticket !== this.ticket) return
      this.state = 'locked'
      this.dismiss?.()
    } catch {
      if (ticket !== this.ticket) return
      this.state = 'idle'
      this.warn()
    }
  }

  warn() {
    this.dismiss = notice('Ctrl shortcuts are active. Use C or X to crouch.', 4600)
  }

  release() {
    this.ticket++
    this.dismiss?.()
    if (this.state === 'pending' || this.state === 'locked') this.device?.unlock()
    this.state = 'idle'
  }
}
