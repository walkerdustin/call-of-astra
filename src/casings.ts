import * as T from 'three'
import { random, ramp } from './math.ts'
import type { Stage } from './render.ts'
import { castMoving } from './sun.ts'

const gravity = 9.81
const floor = 0.0069
const spin = new T.Quaternion(),
  flat = new T.Quaternion()
const axis = new T.Vector3(0.633, 0.631, 0.448).normalize()
const up = new T.Vector3(0, 1, 0)

/** Release the case into the room, independent of subsequent head motion.
 * Analytic flight and rebound arcs also work at fractional film samples. */
class Case {
  mesh: T.Mesh
  start = -Infinity
  origin = new T.Vector3()
  velocity = new T.Vector3()
  initial = new T.Quaternion()
  rate = 0
  landed = false
  constructor(geo: T.BufferGeometry, surface: T.Material) {
    this.mesh = new T.Mesh(geo, surface)
    this.mesh.visible = false
    castMoving(this.mesh)
  }
  pose(t: number) {
    const age = t - this.start
    const m = this.mesh
    m.visible = age >= 0 && age < 3.9
    if (!m.visible) return false
    const v = this.velocity
    const fall = Math.sqrt(v.y * v.y + 2 * gravity * Math.max(0, this.origin.y - floor))
    const contact = (v.y + fall) / gravity
    const tail = Math.max(0, age - contact)
    const horizontal = Math.min(age, contact) + 0.137 * (1 - Math.exp(-tail * 4.68))
    m.position.copy(this.origin).addScaledVector(v, horizontal)
    if (age < contact) m.position.y -= 0.5 * gravity * age * age
    else {
      const first = fall * 0.326,
        second = first * 0.364
      const a = tail - (first * 2) / gravity
      const bounce = a < 0 ? tail * (first - 0.5 * gravity * tail) : a * (second - 0.5 * gravity * a)
      m.position.y = floor + Math.max(0, bounce)
    }
    const turn = this.rate * horizontal
    spin.setFromAxisAngle(axis, turn)
    m.quaternion.copy(this.initial).multiply(spin)
    m.quaternion.slerp(flat.setFromAxisAngle(up, this.rate), ramp(0, 0.44, tail))
    m.scale.setScalar(1 - ramp(3.55, 3.9, age))
    if (this.landed || age < contact) return false
    this.landed = true
    return true
  }
}

export class Casings {
  private rng = random(675)
  private pool: Case[] = []
  private next = 0
  touch: (p: T.Vector3) => void = () => {}
  constructor(stage: Stage, geo: T.BufferGeometry) {
    const mat = stage.surface('prop')
    for (let i = 0; i < 20; i++) {
      const casing = new Case(geo, mat)
      this.pool.push(casing)
      stage.world.add(casing.mesh)
    }
  }
  reset() {
    this.rng = random(675)
    this.next = 0
    for (const c of this.pool) {
      c.start = -Infinity
      c.mesh.visible = false
    }
  }
  eject(t: number, origin: T.Vector3, angle: T.Quaternion, velocity: T.Vector3) {
    const c = this.pool[this.next++ % this.pool.length]
    c.landed = false
    c.start = t + 0.013
    c.origin.copy(origin)
    c.initial.copy(angle)
    c.rate = 29 + this.rng() * 28
    c.velocity
      .set(2.139 + this.rng() * 0.76, 1.261 + this.rng() * 0.621, 0.36 + this.rng() * 0.27)
      .applyQuaternion(angle)
      .add(velocity)
  }
  draw(t: number) {
    for (const casing of this.pool) if (casing.pose(t)) this.touch(casing.mesh.position)
  }
}
