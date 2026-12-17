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
  aim: boolean
  reload: boolean
}

export const defaultSensitivity = 1
// The old 0.30 setting is the reference speed on the new scale.
export const sensitivityUnit = 0.3
export function turnSpeed(aim: number, sensitivity = defaultSensitivity) {
  return 0.0018 * sensitivityUnit * sensitivity * (1 - 0.396 * aim)
}

export const holdCrouch = ['ControlLeft', 'ControlRight', 'KeyC']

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
    aim: false,
    reload: false,
  }
}

/** Events between frames are buffered so a short click still produces one pulse. */
export class Input {
  held = new Set<string>()
  private pressed = new Set<string>()
  private crouched = false
  private dx = 0
  private dy = 0
  down(code: string) {
    if (this.held.has(code)) return
    // Let the player take over a toggled crouch with a hold, then stand
    // on release.
    if (code === 'KeyX') this.crouched = !this.crouched
    if (holdCrouch.includes(code)) this.crouched = false
    this.held.add(code)
    this.pressed.add(code)
  }
  up(code: string) {
    this.held.delete(code)
  }
  motion(x: number, y: number) {
    this.dx += x
    this.dy += y
  }
  clear() {
    this.held.clear()
    this.pressed.clear()
    this.crouched = false
    this.dx = this.dy = 0
  }
  sample(): Controls {
    const held = (s: string) => this.held.has(s)
    const pressed = (s: string) => this.pressed.has(s)
    const c: Controls = {
      ahead: +(held('KeyW') || held('ArrowUp')) - +(held('KeyS') || held('ArrowDown')),
      side: +(held('KeyD') || held('ArrowRight')) - +(held('KeyA') || held('ArrowLeft')),
      dx: this.dx,
      dy: this.dy,
      run: held('ShiftLeft') || held('ShiftRight'),
      jump: pressed('Space'),
      crouch: this.crouched || holdCrouch.some(held),
      inspect: pressed('KeyV'),
      shoot: held('Mouse0') || pressed('Mouse0'),
      aim: held('Mouse2'),
      reload: pressed('KeyR'),
    }
    this.pressed.clear()
    this.dx = this.dy = 0
    return c
  }
}
