import type { Selection } from './loadout.ts'

export interface Controls {
  ahead: number
  side: number
  dx: number
  dy: number
  run: boolean
  crouch: boolean
  jump: boolean
  inspect: boolean
  shoot: boolean
  pressed?: boolean
  select?: Selection
  aim: boolean
  reload: boolean
}

export const defaultSensitivity = 1
// The old 0.30 setting is the reference speed on the new scale.
export const sensitivityUnit = 0.3
export function turnSpeed(aim: number, sensitivity = defaultSensitivity) {
  return 0.0018 * sensitivityUnit * sensitivity * (1 - 0.396 * aim)
}

/** A CSS pixel of finger travel turns the view this many times as far as a
 * mouse count. At 1.0× a half-width swipe on a phone turns about 80°. */
export const touchLook = 6.5

export const holdCrouch = ['ControlLeft', 'ControlRight', 'KeyC']

/** Phones and tablets get the touch layout. `?touch` and `?desktop` force
 * either one. Node tools import this module, so the check guards the DOM. */
export const touchDevice = (() => {
  if (typeof window === 'undefined') return false
  const query = new URLSearchParams(location.search)
  if (query.has('touch')) return true
  if (query.has('desktop')) return false
  return navigator.maxTouchPoints > 0 && matchMedia('(pointer: coarse)').matches
})()

export function idle(): Controls {
  return {
    ahead: 0,
    side: 0,
    dx: 0,
    dy: 0,
    run: false,
    crouch: false,
    jump: false,
    inspect: false,
    shoot: false,
    pressed: false,
    select: undefined,
    aim: false,
    reload: false,
  }
}

/** Events between frames are buffered so a short click still produces one pulse. */
export class Input {
  held = new Set<string>()
  private pressed = new Set<string>()
  private crouched = false
  private selection?: Selection
  private dx = 0
  private dy = 0
  private stick = { x: 0, y: 0, run: false }
  down(code: string) {
    if (this.held.has(code)) return
    if (code === 'Digit1') this.selection = 'kestrel'
    if (code === 'Digit2') this.selection = 'shrike'
    if (code === 'KeyQ') this.selection = 'swap'
    // Let the player take over a toggled crouch with a hold, then stand
    // on release.
    if (code === 'KeyX') this.crouched = !this.crouched
    if (holdCrouch.includes(code)) this.crouched = false
    this.held.add(code)
    this.pressed.add(code)
  }
  wheel() {
    this.selection = 'swap'
  }
  up(code: string) {
    this.held.delete(code)
  }
  motion(x: number, y: number) {
    this.dx += x
    this.dy += y
  }
  /** Analog movement from a virtual stick, in [-1, 1] on each axis. */
  steer(x: number, y: number, run: boolean) {
    this.stick = { x, y, run }
  }
  /** Called with every clear, so other input sources can drop their state. */
  cleared = () => {}
  clear() {
    this.selection = undefined
    this.held.clear()
    this.pressed.clear()
    this.crouched = false
    this.dx = this.dy = 0
    this.stick = { x: 0, y: 0, run: false }
    this.cleared()
  }
  sample(): Controls {
    const held = (s: string) => this.held.has(s)
    const pressed = (s: string) => this.pressed.has(s)
    const axis = (plus: boolean, minus: boolean, analog: number) =>
      Math.max(-1, Math.min(1, +plus - +minus + analog))
    const c: Controls = {
      ahead: axis(held('KeyW') || held('ArrowUp'), held('KeyS') || held('ArrowDown'), this.stick.y),
      side: axis(held('KeyD') || held('ArrowRight'), held('KeyA') || held('ArrowLeft'), this.stick.x),
      dx: this.dx,
      dy: this.dy,
      run: held('ShiftLeft') || held('ShiftRight') || this.stick.run,
      jump: pressed('Space'),
      crouch: this.crouched || holdCrouch.some(held),
      inspect: pressed('KeyV'),
      pressed: pressed('Mouse0'),
      select: this.selection,
      shoot: held('Mouse0') || pressed('Mouse0'),
      aim: held('Mouse2'),
      reload: pressed('KeyR'),
    }
    this.selection = undefined
    this.pressed.clear()
    this.dx = this.dy = 0
    return c
  }
}
