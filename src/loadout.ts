import { clamp } from './math.ts'
import { capacity } from './shared.ts'

// Timings in seconds, movement in metres per second. Keep tuning together
// so the handoff, the camera and the shot simulation use the same weapon.
export const handling = {
  kestrel: {
    capacity,
    automatic: true,
    interval: 0.092,
    draw: 0.239,
    holster: 0.148,
    aimIn: 0.224,
    aimOut: 0.181,
    aimedFov: 0.667,
    aimedSpeed: 2.38,
    sprintRise: 11.2,
    sprintDecay: 18.9,
    hipSpread: 0.0085,
    spreadDecay: 6.32,
  },
  shrike: {
    capacity: 12,
    automatic: false,
    interval: 0.172,
    draw: 0.198,
    holster: 0.123,
    aimIn: 0.167,
    aimOut: 0.142,
    aimedFov: 0.719,
    aimedSpeed: 3.03,
    sprintRise: 13.41,
    sprintDecay: 23.8,
    hipSpread: 0.0071,
    spreadDecay: 10.36,
  },
} as const
export type Gun = keyof typeof handling
export type Selection = Gun | 'swap'

// These contact times drive both the foley and the view model.
export const pistolReload = {
  latch: 0.132,
  draw: 0.446,
  seat: 0.779,
  release: 0.966,
  tactical: 1.142,
  empty: 1.348,
}

/** The handoff happens below frame. Changing the selection midway reverses
 * the current travel without popping a different model into view. */
export class Loadout {
  active: Gun = 'kestrel'
  private wanted: Gun = 'kestrel'
  private lower = 0
  private magazines: Record<Gun, number> = { kestrel: capacity, shrike: handling.shrike.capacity }
  get tuning() {
    return handling[this.active]
  }
  get pistol() {
    return this.active === 'shrike'
  }
  get capacity() {
    return this.tuning.capacity
  }
  get ammo() {
    return this.magazines[this.active]
  }
  set ammo(value: number) {
    this.magazines[this.active] = value
  }
  get switching() {
    return this.lower > 0 || this.active !== this.wanted
  }
  get equipped() {
    // Travel fastest below the screen, keeping both silhouettes in motion.
    return 1 - this.lower ** 3
  }
  get drawing() {
    return this.lower > 0 && this.active === this.wanted
  }
  reset() {
    this.active = this.wanted = 'kestrel'
    this.lower = 0
    this.magazines.kestrel = capacity
    this.magazines.shrike = handling.shrike.capacity
  }
  tick(dt: number, select?: Selection) {
    if (select === 'swap') this.wanted = this.wanted === 'kestrel' ? 'shrike' : 'kestrel'
    else if (select) this.wanted = select
    if (this.active === this.wanted) {
      this.lower = clamp(this.lower - dt / this.tuning.draw)
      return false
    }
    const duration = this.tuning.holster
    this.lower += dt / duration
    if (this.lower < 1) return false
    const excess = (this.lower - 1) * duration
    this.active = this.wanted
    this.lower = clamp(1 - excess / this.tuning.draw)
    return true
  }
}
