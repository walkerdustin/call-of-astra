export const clamp = (n: number, min = 0, max = 1) => Math.min(max, Math.max(min, n))
export const mix = (a: number, b: number, t: number) => a + (b - a) * t
export const ease = (t: number) => t * t * (3 - 2 * t)
export const ramp = (lo: number, hi: number, t: number) => ease(clamp((t - lo) / (hi - lo)))
export const bell = (t: number, center: number, width: number) =>
  Math.exp(-((t - center) ** 2) / (width * width))
export const damp = (a: number, b: number, rate: number, dt: number) => mix(a, b, 1 - Math.exp(-rate * dt))
export function random(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}

/** Exact response of an underdamped spring to a velocity impulse. */
export class Spring {
  value = 0
  velocity = 0
  decay: number
  frequency: number
  constructor(stiffness: number, damping: number) {
    this.decay = damping
    this.frequency = Math.sqrt(stiffness - damping * damping)
  }
  kick(amount: number) {
    this.velocity += amount
  }
  update(dt: number) {
    const w = this.frequency,
      d = this.decay
    const a = dt * w,
      c = Math.cos(a),
      s = Math.sin(a),
      fall = Math.exp(-d * dt)
    const x = this.value,
      b = (this.velocity + d * x) / w
    this.value = fall * (x * c + b * s)
    this.velocity = fall * (this.velocity * c - (w * x + d * b) * s)
    return this.value
  }
  reset() {
    this.value = this.velocity = 0
  }
}
