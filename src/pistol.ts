import * as T from 'three'
import type { Model } from './assets.ts'
import { pistolReload as reload } from './loadout.ts'
import { bell, clamp, ramp } from './math.ts'
import type { Player } from './player.ts'
import type { Stage } from './render.ts'
import { castMoving } from './sun.ts'
import { track } from './track.ts'

const q = new T.Quaternion(),
  point = new T.Vector3()
const euler = new T.Euler(0, 0, 0, 'YXZ')
const magAxis = new T.Vector3(0, 0.95882, -0.28401)
const magRake = Math.atan2(magAxis.z, magAxis.y)

// The action cycles first, followed by the hand, then a short recovery
// below the original sight line. The final key precedes the next shot.
const recoil = track(
  // Time, slide travel, muzzle climb, wrist displacement, finger pressure.
  [0, 0, 0, 0, 0.84],
  [0.012, 0.664, 0.248, 0.623, 1],
  [0.026, 1, 0.694, 0.978, 1],
  [0.037, 0.931, 0.948, 1, 1],
  [0.049, 0.693, 1, 0.792, 0.946],
  [0.069, 0, 0.767, 0.351, 0.781],
  [0.081, 0.038, 0.556, 0.186, 0.61],
  [0.093, 0, 0.333, 0.077, 0.452],
  [0.127, 0, -0.069, -0.067, 0.029],
  [0.15, 0, -0.026, -0.013, 0],
  [0.171, 0, 0, 0, 0],
)

// Position in camera space, pitch, yaw, roll. The magazine is physically
// seated at the same instant in a partial and an empty reload.
const service = track(
  [0, 0, 0, 0, 0, 0, 0],
  [0.092, 0.014, -0.007, 0.008, 0.041, 0.093, -0.118],
  [reload.latch, 0.018, 0.013, 0.012, 0.129, 0.193, -0.297],
  [0.228, 0.044, 0.129, -0.018, 0.253, 0.724, -0.781],
  [0.329, 0.037, 0.147, -0.04, 0.215, 0.765, -0.828],
  [0.509, 0.011, 0.147, -0.066, 0.148, 0.684, -0.813],
  [0.696, 0.014, 0.141, -0.058, 0.108, 0.624, -0.738],
  [0.75, 0.009, 0.127, -0.049, 0.119, 0.577, -0.648],
  [reload.seat, 0.017, 0.139, -0.045, 0.158, 0.594, -0.67],
  [0.827, 0.012, 0.115, -0.033, 0.121, 0.584, -0.622],
  [0.91, 0.009, 0.093, -0.027, 0.092, 0.503, -0.481],
  [1.046, -0.006, 0.006, -0.012, -0.029, 0.11, 0.058],
  [reload.tactical, 0, 0, 0, 0, 0, 0],
)
const inspect = track(
  [0, 0, 0, 0, 0, 0, 0],
  [0.14, 0.028, -0.028, 0.018, 0.129, 0.121, -0.164],
  [0.438, 0.005, 0.093, -0.021, 0.186, 0.888, -0.489],
  [0.676, -0.004, 0.106, -0.032, 0.148, 1.076, -0.369],
  [0.884, 0.002, 0.072, 0.006, 0.074, 0.716, 0.326],
  [1.074, -0.018, 0.031, 0.019, 0.023, 0.516, 0.712],
  [1.262, -0.023, 0.035, 0.014, 0.044, 0.494, 0.788],
  [1.456, -0.009, 0.056, 0.007, 0.113, 0.566, 0.681],
  [1.849, 0.011, 0.11, -0.012, 0.158, 0.913, -0.538],
  [2.043, 0.026, 0.101, -0.042, 0.079, 1.01, -0.63],
  [2.364, -0.011, -0.013, -0.011, -0.056, 0.037, 0.061],
  [2.48, 0, 0, 0, 0, 0, 0],
)

// Mag travel along the raked well, free-hand arc and roll during pickup.
const exchange = track(
  [0, 0, 0, 0, 0],
  [reload.latch, 0, 0, 0, 0],
  [0.181, 0.039, 0, 0, 0],
  [0.25, 0.149, 0, 0, 0],
  [0.364, 0.437, -0.058, 0.073, -0.587],
  [0.41, 0.554, -0.162, 0.125, -0.813],
  [0.532, 0.258, -0.099, -0.102, 0.286],
  [0.59, 0.186, -0.045, -0.057, 0.191],
  [0.631, 0.158, -0.015, -0.02, 0.083],
  [0.676, 0.133, 0, 0, 0],
  [0.727, 0.081, 0, 0, 0],
  [reload.seat, 0, 0, 0, 0],
)
const release = track(
  [0, 0],
  [reload.release - 0.017, 0],
  [reload.release + 0.007, 1],
  [reload.release + 0.019, 0.968],
  [reload.release + 0.032, 1],
)
const peek = track([0, 0], [0.878, 0], [1.003, 0.461], [1.241, 0.478], [1.29, 0], [1.31, 0.022], [1.332, 0])

// The same morph targets drive the colour and real-time shadow passes.
function fitFingers(hand: T.BufferGeometry, poses: T.BufferGeometry[]) {
  hand.morphAttributes.position = poses.map(pose => pose.getAttribute('position'))
  hand.morphAttributes.normal = poses.map(pose => {
    const packed = pose.getAttribute('packedNormal')
    if (packed.count !== hand.getAttribute('position').count) throw Error('Mismatched glove poses')
    const normal = new T.BufferAttribute(new Float32Array(packed.count * 3), 3)
    const signed = (n: number) => (n >= 128 ? n - 256 : n) / 127
    for (let i = 0; i < packed.count; i++)
      normal.setXYZ(i, signed(packed.getX(i)), signed(packed.getY(i)), signed(packed.getZ(i)))
    return normal
  })
  hand.computeBoundingSphere()
}

type Arm = { sleeve: T.Group; axis: T.Vector3; elbow: T.Vector3 }

export class Pistol {
  readonly mount = new T.Group()
  readonly root = new T.Group()
  readonly parts: Record<string, T.Mesh> = {}
  readonly tip = new T.Vector3()
  readonly port = new T.Vector3()
  readonly fiber: T.Vector3
  private muzzle: T.Vector3
  private opening: T.Vector3
  private well: T.Vector3
  private left: Arm
  private right: Arm
  private trigger: T.Group
  private index: T.Group
  private thumb: T.Group
  private strongThumb: T.Group
  private fingers: T.Group
  private barrel: T.Group
  private catch: T.Group
  private support = new T.Group()

  constructor(stage: Stage, model: Model) {
    const metal = stage.surface('gun')
    const { fingers, fist, grasp, index, indexClear, indexFlat } = model.parts
    fitFingers(fingers, [fist, grasp])
    fitFingers(index, [indexClear, indexFlat])
    const node = (name: string) => new T.Vector3().fromArray(model.meta.nodes[name])
    for (const [name, geo] of Object.entries(model.parts)) {
      if (['brass', 'fist', 'grasp', 'indexClear', 'indexFlat'].includes(name)) continue
      const mesh = new T.Mesh(geo, metal)
      mesh.name = name
      this.parts[name] = mesh
      this.root.add(mesh)
      castMoving(mesh)
    }
    const pivot = (name: string, pos: T.Vector3, parent: T.Object3D = this.root) => {
      const group = new T.Group()
      group.position.copy(pos)
      group.add(this.parts[name])
      this.parts[name].position.copy(pos).negate()
      parent.add(group)
      return group
    }
    const arm = (side: string, parent: T.Object3D, x: number): Arm => {
      const wrist = node(side)
      return {
        sleeve: pivot(side + 'Cuff', wrist, parent),
        axis: node(side + 'Elbow')
          .sub(wrist)
          .normalize(),
        elbow: new T.Vector3(x, -0.316, -0.017),
      }
    }
    this.root.add(this.support)
    this.support.add(this.parts.support)
    this.left = arm('left', this.support, -0.254)
    this.right = arm('right', this.root, 0.272)
    this.index = pivot('index', new T.Vector3(0.038, -0.11, -0.033))
    this.trigger = pivot('trigger', new T.Vector3(0, -0.08, -0.102))
    this.barrel = pivot('barrel', new T.Vector3(0, -0.032, -0.244))
    this.catch = pivot('catch', new T.Vector3(-0.034, -0.067, -0.073))
    this.strongThumb = pivot('strongThumb', new T.Vector3(-0.014, -0.103, 0.026))
    this.thumb = pivot('thumb', new T.Vector3(-0.054, -0.105, -0.024), this.support)
    this.fingers = pivot('fingers', new T.Vector3(-0.059, -0.146, -0.057), this.support)
    this.parts.mag.add(this.parts.rounds)
    this.parts.slide.add(this.parts.indicator)
    this.fiber = node('fiber')
    this.muzzle = node('pulse')
    this.opening = node('eject')
    this.well = node('well')
    this.mount.visible = false
    this.mount.add(this.root)
    stage.hands.add(this.mount)
  }

  pose(s: Stage, t: number, p: Player, equip = 1, intensity = 1) {
    this.mount.position.copy(s.camera.position)
    this.mount.quaternion.copy(s.camera.quaternion)
    const { aim, strafe, walking, stride, climb, shotAge, emptyReload } = p
    const k = 1 - aim,
      arc = 4 * aim * k,
      drop = 1 - equip
    const run = p.carry * k * equip
    const breath = Math.sin(1.997 * t + 0.761)
    const roll = Math.sin(stride - 0.18),
      rise = Math.cos(stride * 2 - 0.374)
    const amp = walking * intensity
    const move = amp * k
    const sway = k * (1 - run * 0.49)
    let x = 0.132 * k + move * (0.01 * roll - 0.0027 * rise) + 0.0026 * breath * k
    let y = -0.062 * k + move * (-0.0065 * rise + p.heel.value * 0.69) + 0.00354 * breath * k
    let z = -0.322 - 0.016 * aim + amp * 0.00541 * Math.sin(stride * 2 + 0.193)
    let pitch = 0.042 * k - 0.013 * rise * move - 0.017 * strafe * k
    let yaw = 0.211 * k + roll * 0.016 * move
    let bank = -0.064 * k + 0.031 * roll * amp * (1 - 0.84 * aim)
    // Index toward the notch in an arc, extending the elbows as the sights
    // settle. At full aim only roll and depth can move, keeping both centred.
    x -= 0.015 * arc + (p.swayX * 0.236 + strafe * 0.0113) * sway
    y += 0.0091 * arc + (p.swayY * 0.215 - climb * 0.0046 - p.jumpSpring.value * 0.344) * sway
    z += 0.019 * arc
    yaw += p.swayX * 0.759 * sway - 0.036 * arc
    pitch += 0.026 * arc + (p.swayY * 0.689 + climb * 0.012 + p.jumpSpring.value * 0.73) * sway
    bank += 0.188 * arc + (p.swayX * 0.854 + strafe * 0.077) * k
    // A one-handed high carry. Stride and heel beats have different phases.
    const drive = Math.sin(stride + 0.71) * amp
    x += run * (0.048 + 0.017 * drive)
    y += run * (-0.052 - 0.028 * drive - 0.008 * rise * amp)
    z += run * (0.05 + 0.032 * drive)
    pitch += run * (0.762 + 0.108 * drive - 0.038 * rise * amp)
    yaw += run * (-0.038 - 0.092 * drive)
    bank += run * (-0.218 + 0.123 * drive)

    const [cycle, lift, push, squeeze] = recoil(shotAge)
    const flip = lift * (0.194 - 0.094 * aim)
    const recoilYaw = (p.recoilSide * 0.025 + 0.008) * lift * (1 - 0.53 * aim)
    pitch += flip
    yaw += recoilYaw
    bank += lift * (-0.081 + p.recoilSide * 0.039) * (1 - 0.416 * aim)
    z += 0.116 * Math.sin(flip) + push * (0.022 - 0.008 * aim)
    y += 0.041 * Math.sin(flip) + push * 0.0054
    x -= recoilYaw * 0.211

    const r = p.reload,
      v = p.inspect,
      show = p.inspectionWeight
    const releaseKick = emptyReload ? bell(r, reload.release + 0.013, 0.028) : 0
    const inspectSlide = peek(v)[0] * show
    if (v) {
      const [dx, dy, dz, tilt, turn, lean] = inspect(v)
      x += dx * show
      y += dy * show
      z += dz * show
      pitch += tilt * show
      yaw += turn * show
      bank += lean * show
    }
    if (r) {
      // An empty gun stays on its side for the thumb release.
      const delay = emptyReload ? (reload.empty - reload.tactical) * ramp(0.821, 1.105, r) : 0
      const [dx, dy, dz, tilt, turn, lean] = service(r - delay)
      x += dx
      y += dy - releaseKick * 0.0043
      z += dz - releaseKick * 0.0079
      pitch += tilt - releaseKick * 0.047
      yaw += turn
      bank += lean + releaseKick * 0.044
    }
    x += 0.152 * drop
    y -= 0.423 * drop
    z += 0.036 * drop
    pitch -= drop * 1.117
    yaw += drop * 0.26
    bank -= 0.489 * drop
    this.root.position.set(x, y, z)
    this.root.rotation.set(pitch, yaw, bank, 'YXZ')
    s.shared.optic.value = 0
    const fov = 51.3 - 7.5 * aim
    if (Math.abs(s.nearCamera.fov - fov) > 0.0001) {
      s.nearCamera.fov = fov
      s.nearCamera.updateProjectionMatrix()
    }
    const locked = !p.ammo || emptyReload ? (1 - release(r)[0]) * ramp(0, 0.027, shotAge) : 0
    const slide = Math.max(locked, cycle, inspectSlide)
    this.parts.slide.position.z = slide * 0.054
    this.parts.indicator.visible = p.ammo > 0 && slide < 0.24
    this.parts.chamber.visible = p.ammo > 0 && (inspectSlide > 0 || (slide > 0 && shotAge > 0.041 && !locked))
    this.barrel.rotation.x = slide * 0.046
    this.barrel.position.z = -0.244 + 0.006 * ramp(0, 0.45, slide)
    this.catch.rotation.x = -0.134 * locked + releaseKick * 0.179
    this.strongThumb.rotation.x = 0.167 * locked - 0.181 * releaseKick
    this.trigger.rotation.x = -squeeze * 0.302
    this.index.rotation.y = squeeze * 0.092
    this.index.rotation.x = 0.019 * squeeze
    const safe = Math.max(
      ramp(0, 0.121, v) * (1 - ramp(2.127, 2.369, v)) * show,
      ramp(0.013, 0.145, r) * (1 - ramp(p.reloadTime - 0.223, p.reloadTime - 0.046, r)),
      ramp(0.095, 0.78, run),
      ramp(0, 0.5, drop),
    )
    const finger = this.parts.index.morphTargetInfluences!
    finger[1] = ramp(0.443, 1, safe)
    finger[0] = ramp(0, 0.55, safe) * (1 - finger[1])
    this.poseSupport(p, run, drive, drop, inspectSlide)
    this.poseArm(this.left, this.support)
    this.poseArm(this.right)
    this.root.updateWorldMatrix(true, false)
    this.tip.copy(this.muzzle).applyMatrix4(this.root.matrixWorld)
    this.port.copy(this.opening).applyMatrix4(this.root.matrixWorld)
  }

  private poseSupport(p: Player, run: number, drive: number, drop: number, inspectSlide: number) {
    const hand = this.support,
      mag = this.parts.mag
    const t = p.reload
    const [travel, dx, dz, twist] = exchange(t)
    this.parts.rounds.visible = !p.emptyReload || t > 0.387
    mag.position.copy(this.well).addScaledVector(magAxis, -travel)
    mag.position.x += dx
    mag.position.z += dz
    mag.rotation.set(magRake + twist * 0.36, -twist * 0.47, twist, 'YXZ')
    hand.position.set(-drop * 0.126, -drop * 0.147, 0.048 * drop)
    hand.rotation.set(0, 0, 0)
    // Start the step with the left arm forward. Work back from the target
    // wrist position to avoid swinging it around the pistol's pivot.
    if (run > 0) {
      q.setFromEuler(euler.set(0.563 - drive * 0.107, -0.26, -0.495 - drive * 0.209))
      point.copy(this.left.sleeve.position).applyQuaternion(q).negate()
      point.x += -0.279 - drive * 0.023
      point.y += -0.256 + drive * 0.076
      point.z += -0.313 - drive * 0.091
      this.reach(point, q, run)
    }
    const show = p.inspectionWeight,
      v = p.inspect
    const check = show * ramp(0.657, 0.891, v) * (1 - ramp(1.346, 1.654, v))
    const part = show * ramp(0.107, 0.34, v) * (1 - ramp(2.038, 2.38, v))
    hand.position.x -= 0.101 * part - 0.091 * check
    hand.position.y -= 0.187 * part - 0.244 * check
    hand.position.z += 0.041 * part + 0.026 * check + 0.054 * inspectSlide
    hand.rotation.x += 0.164 * part - 0.138 * check
    hand.rotation.y += 0.353 * part - 0.353 * check
    const grab = ramp(0.288, 0.476, t) * (1 - ramp(0.808, 1.039, t))
    const out = ramp(0.041, 0.303, t) * (1 - ramp(0.808, 1.039, t))
    if (out) {
      const blend = clamp(grab / out)
      point.set(-0.19, -0.423, -0.247)
      q.setFromEuler(euler.set(-0.386, 0.1, -0.39))
      this.reach(point, q, out * (1 - blend))
      // Seat the fresh magazine with the heel of the hand. A lateral arc
      // keeps the fingertips clear of the grip when returning to support.
      point.set(0.009, 0.132, 0.055).applyQuaternion(mag.quaternion).add(mag.position)
      hand.position.lerp(point, grab)
      hand.quaternion.slerp(mag.quaternion, grab)
      const peel = bell(t, 0.919, 0.055) * out
      hand.position.x -= peel * 0.151 + bell(t, 0.145, 0.06) * out * 0.127
      hand.position.y -= peel * 0.091
      hand.position.z += peel * 0.018
    }
    const loosen = out * (1 - grab) + 0.628 * (part - check) + drop
    const weights = this.parts.fingers.morphTargetInfluences!
    weights[0] = ramp(0.234, 0.901, run) * (1 - grab)
    weights[1] = grab
    this.fingers.rotation.y = loosen * 0.671
    this.thumb.rotation.y = -0.146 * loosen + 0.168 * grab - 0.221 * run
    this.thumb.rotation.x = -0.311 * grab - 0.45 * run - 0.076 * part
  }

  private reach(desired: T.Vector3, orientation: T.Quaternion, weight: number) {
    const inverse = this.inverse.copy(this.root.quaternion).invert()
    this.support.position.lerp(desired.sub(this.root.position).applyQuaternion(inverse), weight)
    this.support.quaternion.slerp(orientation.premultiply(inverse), weight)
  }
  private inverse = new T.Quaternion()
  private poseArm(arm: Arm, hand?: T.Object3D) {
    const direction = point
      .copy(arm.elbow)
      .sub(this.root.position)
      .applyQuaternion(this.inverse.copy(this.root.quaternion).invert())
    if (hand) direction.sub(hand.position).applyQuaternion(this.inverse.copy(hand.quaternion).invert())
    direction.sub(arm.sleeve.position).normalize()
    arm.sleeve.quaternion.setFromUnitVectors(arm.axis, direction)
  }
}
