import * as T from 'three'
import { random, ramp } from './math.ts'
import { castMoving } from './sun.ts'
import type { Model } from './assets.ts'
import type { Stage } from './render.ts'
import type { Billboards } from './billboards.ts'
import type { Vesper } from './vesper.ts'

const gravity = 15.8
const drag = 0.816
const height = 0.116
const life = 1.982
const flight = (t: number) => (1 - Math.exp(-t * drag)) / drag
const scratch = new T.Vector3()
const rotation = new T.Quaternion()

/** Reuse the actual duct and blades. The burst and the trailer both evaluate
 * the same analytic trajectory, even when a frame is skipped or time slows.
 */
class Rotor {
  root = new T.Group()
  private fan = new T.Group()
  private material: T.ShaderMaterial
  private hub = new T.Vector3()
  private spin = new T.Vector3()
  private axis = new T.Vector3()
  private origin = new T.Vector3()
  private initial = new T.Quaternion()
  private rest = new T.Quaternion()
  private velocity = new T.Vector3()
  private sign: number
  private birth = -100
  private speed = 0
  private landing = 0
  private contact = false
  private jitter = 0
  constructor(stage: Stage, model: Model, sign: number) {
    this.sign = sign
    const name = sign < 0 ? 'port' : 'starboard'
    const mat = (this.material = stage.surface('pod'))
    this.hub.fromArray(model.meta.nodes[name + 'Fan'])
    const caseMesh = new T.Mesh(model.parts[name], mat)
    const blades = new T.Mesh(model.parts[name + 'Fan'], mat)
    for (const mesh of [caseMesh, blades]) mesh.position.copy(this.hub).negate()
    this.axis.set(0, 1, 0).applyEuler(new T.Euler(0.213, 0, sign * 0.138, 'ZXY'))
    this.fan.add(blades)
    this.root.add(caseMesh, this.fan)
    this.root.visible = false
    castMoving(this.root)
    stage.world.add(this.root)
  }
  release(pod: Vesper, time: number, rng: () => number) {
    const s = this.sign
    this.birth = time
    this.contact = false
    this.root.visible = true
    this.initial.copy(pod.root.quaternion)
    this.origin.copy(this.hub).applyQuaternion(this.initial).add(pod.root.position)
    const side = scratch.set(s, 0, 0).applyQuaternion(this.initial)
    this.velocity.copy(side).multiplyScalar(3.35 + 2.01 * rng())
    this.velocity.y = (s < 0 ? 2.16 : 1.817) + rng() * 2.13
    this.velocity.addScaledVector(side.set(0, 0, 1).applyQuaternion(this.initial), 0.91 + rng() * 1.747)
    this.spin.set(-0.39 + 0.873 * rng(), 0.479 * rng(), s * (0.314 + 0.839 * rng())).normalize()
    this.speed = 11.257 + rng() * 9.725
    this.rest.setFromEuler(new T.Euler(-0.213, 6.28 * rng(), -s * 0.138, 'YXZ'))
    const vy = this.velocity.y
    this.landing = (vy + Math.sqrt(vy * vy + 2 * gravity * Math.max(0.003, this.origin.y - height))) / gravity
    this.jitter = rng() * 73
  }
  clear() {
    this.root.visible = false
  }
  private at(out: T.Vector3, t: number) {
    const d = Math.min(t, this.landing)
    const tail = Math.max(0, t - this.landing)
    const skid = (1 - Math.exp(-tail * 4.652)) * 0.128
    out.copy(this.origin).addScaledVector(this.velocity, flight(d) + skid)
    out.y = this.origin.y + this.velocity.y * d - 0.5 * gravity * d * d
    if (tail) out.y += 0.242 * Math.abs(Math.sin(tail * 10.54)) * Math.exp(-tail * 3.786)
    return out
  }
  draw(t: number, eye: T.Vector3, particles: Billboards, touch: (p: T.Vector3) => void) {
    const root = this.root
    if (!root.visible) return
    const age = t - this.birth
    if (age >= life || age < 0) {
      this.clear()
      return
    }
    const p = this.at(root.position, age)
    const tail = age - this.landing
    const opacity = (1 - ramp(life - 0.412, life, age)) * ramp(0.351, 1.176, p.distanceTo(eye))
    root.scale.setScalar(opacity)
    const spin = this.speed * flight(age)
    root.quaternion.copy(this.initial).premultiply(rotation.setFromAxisAngle(this.spin, spin))
    root.quaternion.slerp(this.rest, ramp(-0.073, 0.486, tail))
    this.fan.quaternion.setFromAxisAngle(this.axis, this.sign * spin * 1.927)
    this.material.uniforms.charge.value = (1 - ramp(0.021, 0.301, age)) * (1 + 0.58 * Math.sin(age * 122))
    this.material.uniforms.damage.value = 0.496 * Math.exp(-age * 18.6)
    if (tail >= 0 && !this.contact) {
      this.contact = true
      touch(p)
    }
    // A curled trail of hot debris at the torn hinge. It lags the heavy part.
    const tip = scratch
      .set(-this.sign * 0.281, 0.017, 0)
      .applyQuaternion(root.quaternion)
      .add(p)
    const heat = (1 - ramp(0.075, 0.521, age)) * opacity
    if (heat > 0) {
      particles.add(tip, 0.42, 0.42, 0, 5.51, 1.035, 0.051, heat)
      particles.add(tip, 0.132, 0.153, 4, 8.52, 2.1, 0.077, heat, age * 10)
      for (let j = 1; j <= 9; j++) {
        const life = age - j * 0.029
        if (life < 0) break
        const lag = 1 - j / 10
        const pos = this.at(scratch, life)
        pos.x -= this.sign * (0.055 + 0.065 * Math.sin(j + age * 7))
        pos.y += 0.032 * j
        pos.z += 0.041 * Math.sin(j)
        const scale = 0.176 + 0.041 * j
        particles.add(
          pos,
          scale,
          scale,
          3,
          0.093 + lag * 0.524,
          0.115 + lag * 0.15,
          0.124,
          heat * 0.589 * lag,
          this.jitter + j + age,
        )
      }
    }
    if (tail > 0 && tail < 0.243) {
      for (let j = 0; j < 7; j++) {
        const amt = j / 7,
          velocity = 1.14 + amt * 2.9
        const pos = scratch.copy(p)
        pos.x += Math.cos(this.jitter + j * 1.2) * velocity * tail
        pos.z += Math.sin(this.jitter + j * 1.2) * velocity * tail
        pos.y = 0.024 + tail * (1.042 + amt) - 8 * tail * tail
        particles.add(pos, 0.12, 0.02, 1, 4.14, 0.873, 0.123, 1 - tail / 0.243, j + tail * 7)
      }
    }
  }
}

export class Wreckage {
  private rotors: Rotor[] = []
  private cursor = 0
  private eye: T.Vector3
  private rng = random(1151)
  touch: (pos: T.Vector3) => void = () => {}
  constructor(stage: Stage, model: Model) {
    this.eye = stage.camera.position
    for (let i = 0; i < 6; i++) for (const side of [-1, 1]) this.rotors.push(new Rotor(stage, model, side))
  }
  release(pod: Vesper, time: number) {
    for (let i = 0; i < 2; i++) {
      this.rotors[this.cursor].release(pod, time, this.rng)
      this.cursor = (this.cursor + 1) % this.rotors.length
    }
  }
  reset() {
    this.rng = random(1151)
    this.cursor = 0
    for (const rotor of this.rotors) rotor.clear()
  }
  draw(t: number, particles: Billboards) {
    for (const rotor of this.rotors) rotor.draw(t, this.eye, particles, this.touch)
  }
}
