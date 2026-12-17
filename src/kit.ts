import * as T from 'three'
import { bell, mix, ramp } from './math.ts'
import { track } from './track.ts'
import { gate, opening } from './shared.ts'
import { castMoving } from './sun.ts'
import type { Model } from './assets.ts'
import type { Stage } from './render.ts'
import type { Weapon } from './weapon.ts'
import type { Effects } from './effects.ts'

const zero = new T.Vector3(),
  Z = new T.Vector3(0, 0, 1)
const target = new T.Vector3(),
  relative = new T.Vector3()
const rotation = new T.Quaternion(),
  euler = new T.Euler(0, 0, 0, 'YXZ')
const tilt = new T.Quaternion().setFromAxisAngle(Z, -0.048)
export const strike = new T.Vector3(0.283, 1.367, gate.z + gate.skin + 0.001)
const present = track(
  // Time, camera-relative grip, pitch, yaw, roll
  [4.87, -0.372, -0.412, -0.219, 0.716, 0.79, -0.56],
  [5.06, -0.245, -0.191, -0.315, 0.381, 0.68, -0.533],
  [5.239, -0.132, -0.052, -0.375, 0.153, 0.452, -0.284],
  [5.35, -0.091, -0.028, -0.354, 0.083, 0.377, -0.197],
  [5.494, -0.055, 0.009, -0.454, 0.016, 0.295, -0.102],
  [opening.plant, -0.037, -0.014, -0.48, 0.007, 0.276, -0.08],
)
const withdraw = track(
  // Motion about the planted hand in door coordinates
  [5.65, 0, 0, 0, 0, 0, 0],
  [5.78, -0.007, 0.004, 0.026, 0.148, -0.08, 0.063],
  [5.937, -0.068, 0.011, 0.094, 0.183, -0.186, 0.163],
  [6.104, -0.172, -0.113, 0.211, 0.183, -0.287, 0.244],
  [6.32, -0.258, -0.883, 0.378, 1.084, -0.761, 0.896],
)
const switchPose = track(
  [6.61, -0.337, -0.415, -0.167, 0.694, 0.741, -0.477],
  [6.86, -0.254, -0.214, -0.283, 0.361, 0.626, -0.302],
  [7.167, -0.166, -0.061, -0.313, 0.205, 0.48, -0.076],
  [7.406, -0.15, -0.065, -0.318, 0.177, 0.444, -0.159],
  [7.57, -0.143, -0.053, -0.316, 0.206, 0.434, -0.201],
  [7.659, -0.143, -0.07, -0.309, 0.27, 0.39, -0.152],
  [7.74, -0.155, -0.078, -0.325, 0.28, 0.451, -0.129],
  [7.863, -0.201, -0.047, -0.297, 0.433, 0.701, -0.276],
  [8.14, -0.237, -0.177, -0.256, 0.66, 0.653, -0.497],
  [8.521, -0.34, -0.5, -0.131, 1.053, 0.312, -0.981],
)

/** Single left forearm shared between cover, the press and the radio.
 * Solve toward an off-screen elbow while keeping the cuff at the hand. */
export class BreachKit {
  private stage: Stage
  private charge = new T.Group()
  private planting = new T.Group()
  private remote = new T.Group()
  private nodes: Record<string, T.Group> = {}
  private sleeve = new T.Group()
  private rest = new T.Quaternion()
  private watch = new T.Matrix4()
  private wrist = new T.Vector3()
  private props = new T.Group()
  constructor(stage: Stage, model: Model, weapon: Weapon) {
    this.stage = stage
    const surface = stage.surface('prop')
    const pt = (key: string) => new T.Vector3().fromArray(model.meta.nodes[key])
    const attach = (name: string, parent: T.Group, anchor: T.Vector3) => {
      const part = new T.Mesh(model.parts[name], surface)
      const root = new T.Group()
      const center = model.meta.nodes[name] ? pt(name) : anchor
      root.position.subVectors(center, anchor)
      part.position.copy(center).negate()
      root.add(part)
      parent.add(root)
      this.nodes[name] = root
      return root
    }
    for (const id of ['breach', 'readout', 'pip0', 'pip1', 'pip2', 'pip3', 'pip4'])
      attach(id, this.charge, zero)
    const hand = pt('hand'),
      remote = pt('remote')
    for (const id of ['palm', 'plantThumb']) attach(id, this.planting, hand)
    for (let i = 0; i < 4; i++) {
      const finger = attach('digit' + i, this.planting, hand)
      attach('pad' + i, finger, pt('digit' + i))
    }
    for (const id of ['controller', 'grip', 'button', 'press']) attach(id, this.remote, remote)
    for (const [group, anchor, id] of [
      [this.planting, hand, 'plantWrist'],
      [this.remote, remote, 'switchWrist'],
    ] as const) {
      const pin = new T.Group()
      pin.position.copy(pt(id)).sub(anchor)
      this.nodes[id] = pin
      group.add(pin)
    }
    const cuff = new T.Mesh(weapon.parts.sleeve.geometry, surface)
    cuff.position.copy(weapon.parts.sleeve.position)
    this.rest.setFromUnitVectors(weapon.forearm, Z)
    this.sleeve.add(cuff)
    this.props.add(this.sleeve, this.planting, this.charge, this.remote)
    castMoving(this.props)
    stage.world.add(this.props)
    this.hide()
  }
  hide() {
    this.props.visible = false
    this.stage.shared.contact.value.setScalar(0)
  }
  private arm(id: string, turn: number) {
    const c = this.stage.camera
    const w = this.nodes[id].getWorldPosition(this.wrist)
    const elbow = relative.set(-0.361, -0.363, -0.075).applyQuaternion(c.quaternion).add(c.position)
    this.sleeve.position.copy(w)
    const up = target.set(0, 1, 0).applyQuaternion(c.quaternion)
    this.watch.lookAt(elbow, w, up)
    this.sleeve.quaternion.setFromRotationMatrix(this.watch)
    this.sleeve.rotateZ(turn)
    this.sleeve.quaternion.multiply(this.rest)
  }
  frame(t: number, fx: Effects) {
    const { charge, planting, remote, nodes, sleeve, stage } = this
    const cam = stage.camera
    const age = t - opening.plant
    const u = stage.shared
    charge.visible = t >= 4.87 && t < opening.blast
    planting.visible = charge.visible && t < 6.32
    remote.visible = t >= 6.61 && t < 8.521
    sleeve.visible = planting.visible || remote.visible
    this.props.visible = charge.visible || remote.visible
    u.contact.value.setScalar(0)
    if (!this.props.visible) return
    if (charge.visible) {
      const [x, y, z, rx, ry, rz] = present(t)
      const dock = ramp(5.305, opening.plant, t)
      const slam = bell(age, -0.044, 0.045) * 0.022
      charge.position
        .set(x, y, z + slam)
        .applyQuaternion(cam.quaternion)
        .add(cam.position)
        .lerp(strike, dock)
      charge.quaternion
        .copy(cam.quaternion)
        .multiply(rotation.setFromEuler(euler.set(rx, ry, rz)))
        .slerp(tilt, dock)
      const q = charge.position
      u.contact.value.set(q.x, q.y, q.z, dock)
      nodes.readout.visible = age > 0.493
      for (let i = 0; i < 5; i++) nodes['pip' + i].visible = age > 0.087 + i * 0.081
      if (age > 0.087) {
        const power = 0.35 + 0.65 * bell((age - 0.087) % 0.394, 0.074, 0.077)
        target.set(0.044, -0.043, 0.082).applyQuaternion(charge.quaternion).add(q)
        fx.batch.add(target, 0.31, 0.267, 0, 0.996, 0.041, 0.002, power * 0.71)
        fx.batch.add(target, 0.37, 0.012, 1, 1.612, 0.096, 0.008, power * 0.49)
        u.impulsePos.value[2].copy(target).add(relative.set(0.015, 0.068, 0.074))
        u.impulseColor.value[2].set(0.211, 0.004, 0.001).multiplyScalar(power)
      }
    }
    if (planting.visible) {
      const open = ramp(5.669, 5.977, t)
      const [x, y, z, rx, ry, rz] = withdraw(t)
      planting.position
        .set(x, y, z - bell(t, 5.563, 0.035) * 0.006)
        .applyQuaternion(charge.quaternion)
        .add(charge.position)
      planting.quaternion.copy(charge.quaternion).multiply(rotation.setFromEuler(euler.set(rx, ry, rz)))
      for (let i = 0; i < 4; i++) {
        const extend = ramp(5.65 + 0.021 * i, 5.881 + 0.022 * i, t)
        const curl = ramp(5.906, 6.185, t)
        nodes['digit' + i].rotation.set(0.134 * extend - 0.312 * curl, 0, (i - 1.42) * 0.136 * extend)
        nodes['pad' + i].rotation.x = 1.058 * extend - 0.426 * curl
      }
      nodes.plantThumb.rotation.set(open * 0.25, -open * 0.15, -open * 0.596)
      this.arm('plantWrist', mix(0.169, 0.519, open))
    }
    if (remote.visible) {
      const [x, y, z, rx, ry, rz] = switchPose(t)
      remote.position.set(x, y, z).applyQuaternion(cam.quaternion).add(cam.position)
      remote.quaternion.copy(cam.quaternion).multiply(rotation.setFromEuler(euler.set(rx, ry, rz)))
      const touch = ramp(7.452, 7.597, t),
        push = ramp(7.602, 7.654, t)
      nodes.press.rotation.set(0.16 * (1 - touch) - push * 0.094, 0, 0.286 * (1 - touch))
      nodes.button.position.z = 0.034 - 0.007 * push
      this.arm('switchWrist', -0.537)
    }
  }
}
