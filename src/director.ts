import * as T from 'three'
import { bell, mix, ramp } from './math.ts'
import type { Stage } from './render.ts'
import type { Effects } from './effects.ts'
import type { Player } from './player.ts'
import type { Drill } from './drill.ts'
import type { Weapon } from './weapon.ts'
import type { Vesper } from './vesper.ts'
import { opening, pull } from './shared.ts'
import type { Model } from './assets.ts'
import { Entry } from './entry.ts'
import { track } from './track.ts'

const temp = new T.Vector3()
const settlePose = new T.Quaternion()
const key = new T.Vector3(3.964, 3.407, -6.217)
const focusOffset = new T.Vector3(0, 0, 0.316)
const flight = track(
  [opening.unfold, 3.964, 3.407, -6.217, 0, 0.01, 0],
  [2.21, 3.783, 3.381, -5.841, 0.117, -0.208, 0.224],
  [2.491, 1.632, 2.425, -1.682, 0.225, -0.384, 0.386],
  [2.688, 0.293, 1.951, 0.891, 0.123, -0.129, -0.028],
  [2.825, 0.017, 2.008, 1.138, 0.061, 0.071, -0.182],
  [pull.hover, 0, 2.067, 1.18, 0, 0.0, 0],
)
const pullback = track(
  [opening.unfold, 0.12, -0.048, 1.002, 0.091, 35.8],
  [2.236, 0.238, -0.151, 1.236, 0.106, 39.46],
  [2.506, 0.65, -0.379, 2.03, -0.163, 45.21],
  [2.741, 0.33, -0.286, 2.445, -0.084, 44.38],
  [2.89, 0.173, -0.372, 3.676, 0.017, 47.87],
  [3.099, 0.391, -0.291, 8.391, 0.12, 59.18],
  [3.276, 0.55, -0.131, 12.848, 0.04, 66.1],
  [3.448, 0.43, -0.31, 16.913, -0.052, 67.43],
  [pull.run, -0.232, -0.47, 20.355, 0.018, 63.26],
)

export class Director {
  private stage: Stage
  private fx: Effects
  private player: Player
  private drill: Drill
  private star: Vesper
  private entry: Entry
  private last = -1
  constructor(stage: Stage, fx: Effects, p: Player, w: Weapon, drill: Drill, kit: Model) {
    this.stage = stage
    this.fx = fx
    this.player = p
    this.drill = drill
    this.star = drill.targets[0].pod
    this.entry = new Entry(stage, fx, p, w, kit)
  }
  reset() {
    this.entry.reset()
    this.last = -1
    this.player.reset()
    this.drill.reset()
    this.fx.reset()
    for (const a of this.drill.targets) a.pod.root.visible = false
  }
  private lens(roll: number, fov: number, distance: number, aperture: number) {
    const c = this.stage.camera
    c.rotateZ(roll)
    c.fov = fov
    c.updateProjectionMatrix()
    c.updateMatrixWorld()
    const l = this.stage.post.look
    l.aperture.value = aperture
    l.focus.value = distance
  }
  private cameraLight(pos: T.Vector3, t: number, intensity: number) {
    const u = this.stage.shared
    u.impulsePos.value[2].copy(pos).add(temp.set(-0.576 + 0.386 * Math.cos(t * 7.13), 0.35, 0.512))
    u.impulseColor.value[2].set(0.242, 0.466, 0.685).multiplyScalar(intensity)
    u.impulsePos.value[3].copy(pos).add(temp.set(0.108, -0.123, 0.526))
    u.impulseColor.value[3].set(0.343, 0.004, 0.0003).multiplyScalar(intensity)
  }
  private resetLook() {
    const l = this.stage.post.look
    l.brightness.value = 0.856
    l.chroma.value = 0.11
    l.vignette.value = 0.262
    l.fade.value = l.aperture.value = l.blur.value = l.bars.value = l.flash.value = 0
    l.scatter.value = 0.65
    l.cinema.value = l.rush.value = l.shock.value = 0
    this.stage.shared.optic.value = 0
  }
  end(keepSparks = false) {
    this.entry.reset()
    this.stage.hands.visible = true
    this.resetLook()
    this.stage.camera.updateProjectionMatrix()
    this.player.reset()
    this.drill.reset()
    if (!keepSparks) this.fx.reset()
  }
  // A continuous take for the home screen. Offset the film back to leave room
  // for the title without stretching the drone near the edge of a wide lens.
  poster(t: number, mx = 0, my = 0) {
    const s = this.stage,
      c = s.camera,
      l = s.post.look,
      d = this.star
    this.resetLook()
    s.telemetry.refresh(t)
    s.hands.visible = false
    const a = 2.919 + Math.sin(0.231 * t) * 0.078 + mx * 0.057
    const angle = Math.sin(t * 0.711 + 0.523)
    const power = 0.746 + 0.108 * Math.sin(t * 2.519) + 0.23 * bell(t % 7.21, 4.4, 0.15)
    d.root.visible = true
    d.root.position.set(
      0.5 + 0.086 * Math.sin(t * 0.493),
      2.52 + 0.051 * Math.sin(t * 1.516),
      3.8 + 0.036 * Math.cos(t * 1.21),
    )
    d.root.rotation.set(
      0.019 + 0.076 * angle,
      a - 0.519 + 0.086 * Math.sin(t * 0.667) - mx * 0.066,
      -0.298 - 0.096 * Math.cos(t * 0.912),
    )
    d.animate(t, power, 1, 0.059, 0, 0.088)
    const distance = 2.16 + 0.048 * Math.sin(t * 0.31)
    c.position.set(
      Math.sin(a) * distance,
      -0.264 + 0.053 * Math.cos(t * 0.63) + my * 0.076,
      Math.cos(a) * distance,
    )
    c.position.add(d.root.position)
    c.lookAt(d.root.position)
    this.lens(0.139 + 0.033 * Math.sin(0.53 * t), 31.6, distance - 0.237, 18.3)
    c.projectionMatrix.elements[8] = -0.51 - 0.027 * angle + 0.026 * mx
    c.projectionMatrix.elements[9] = -0.016 - 0.047 * Math.sin(t * 1.516) - 0.044 * my
    c.projectionMatrixInverse.copy(c.projectionMatrix).invert()
    l.brightness.value = 0.764
    l.scatter.value = 0.667
    l.chroma.value = 0.366
    l.vignette.value = 0.558
    l.cinema.value = 0.994
    this.fx.begin(t)
    this.fx.drone(d, 4, power * 0.927, true)
    this.cameraLight(d.root.position, t, 1.114)
    this.fx.finish(t)
  }
  frame(t: number, field = 63) {
    if (t < this.last) this.reset()
    const { stage: s, fx, drill } = this,
      c = s.camera,
      l = s.post.look
    const iris = t >= opening.iris && t < opening.unfold
    if (t >= opening.iris && this.last < opening.iris) fx.reset()
    this.resetLook()
    const film = 1 - ramp(10.03, opening.end, t)
    l.cinema.value = film
    l.bars.value = 0.119 * film
    l.vignette.value = 0.262 + 0.282 * film
    l.chroma.value = 0.11 + 0.57 * film
    s.telemetry.refresh(t)
    fx.begin(t)
    this.entry.doors(t)
    s.hands.visible = false
    this.star.root.visible = t >= opening.iris
    if (iris) {
      const seconds = t - opening.iris
      this.wake(seconds, seconds / (opening.unfold - opening.iris))
    } else {
      if (t >= opening.unfold && t < pull.run) this.reverse(t)
      if (t < opening.iris || t >= pull.join) this.entry.pov(t, field)
      if (t >= opening.unfold) {
        const close = t < pull.hover
        for (let i = 0; i < drill.remaining; i++) {
          const target = drill.targets[i]
          const d = target.pod
          if (!target.slot && close) continue
          d.root.position.copy(target.home)
          if (target.slot && close) {
            const f = 1 - ramp(2.139, pull.hover, t)
            d.root.position.y += 2.34 * f
            d.root.position.x += Math.sign(target.home.x) * 1.246 * f
            d.root.position.z -= 1.821 * f
          }
          target.tick(0, t, 0, c.position, false)
          fx.drone(d, target.slot)
        }
      }
    }
    fx.finish(t)
    c.updateMatrixWorld()
    this.last = t
    return t
  }
  private wake(t: number, u: number) {
    const s = this.stage,
      c = s.camera,
      l = s.post.look,
      d = this.star
    const activate = ramp(0.251, 0.469, t),
      open = ramp(0.291, 0.644, t)
    const surge = bell(t, 0.489, 0.073),
      snap = bell(t, 0.314, 0.043)
    const motion = activate * 0.29 + u * 0.71
    const shake = surge * 0.0123 + snap * 0.0071
    d.root.position.copy(key)
    d.root.rotation.set(0, 0.01, 0)
    d.animate(
      t + opening.iris,
      0.004 + activate * (0.623 + surge * 2.444) + 0.271 * bell(t, 0.224, 0.029),
      open,
      0.765,
    )
    c.position
      .copy(key)
      .add(temp.set(-0.292 + 0.412 * motion, 0.117 - 0.165 * u, 0.915 + 0.238 * u - 0.151 * activate))
    c.position.x += shake * Math.sin(t * 171)
    c.position.y += shake * Math.cos(t * 149)
    c.lookAt(key.x - 0.058 * (1 - motion), key.y + 0.031 * (1 - motion), key.z + 0.303)
    this.lens(
      -0.366 + 0.457 * motion + shake * 1.704,
      30.6 + u * 5.2,
      Math.max(
        0.35,
        c.position.distanceTo(temp.copy(key).add(focusOffset)) - 0.061 * (1 - ramp(0.0, 0.254, t)),
      ),
      19,
    )
    l.brightness.value = 0.291 + 0.208 * activate
    l.chroma.value += surge * 3.646
    l.flash.value = 0.103 * surge
    l.fade.value = 0.2 * (1 - ramp(0, 0.059, t))
    l.rush.value = surge * 0.49
    l.scatter.value = 0.224
    this.fx.drone(d, 0, activate * (0.573 + 1.654 * surge), true)
    this.cameraLight(key, t, 0.36 + activate * 0.629 + surge * 1.33)
  }

  private reverse(t: number) {
    const s = this.stage,
      c = s.camera,
      l = s.post.look,
      d = this.star
    const [x, y, z, rx, ry, rz] = flight(t)
    const deploy = ramp(opening.unfold, 2.454, t)
    const speed = ramp(2.714, 3.232, t) * (1 - ramp(3.265, 3.837, t))
    const [dx, dy, dz, roll, fov] = pullback(t)
    const boost = bell(t, 2.348, 0.093)
    const settle = ramp(2.07, 2.776, t)
    c.position.set(x + dx, y + dy, z + dz)
    if (t < pull.hover) {
      d.root.position.set(x, y, z)
      d.root.rotation.set(rx, ry, rz)
      const level = ramp(2.784, pull.hover, t)
      const bank = -Math.cos(t * 1.371) * 0.041
      if (level > 0) {
        settlePose.copy(d.root.quaternion)
        temp.copy(c.position)
        temp.y += 0.072 * Math.sin(t * 1.5)
        d.root.lookAt(temp)
        d.root.rotateZ(bank)
        d.root.quaternion.slerp(settlePose, 1 - level)
      }
      const power = mix(0.627 + 0.41 * deploy + boost * 0.74, 1 + Math.sin(t * 3.86) * 0.139, level)
      d.animate(t, power, 1, 0.765 * (1 - deploy), 0, 0.138 * boost + bank * 0.52 * level)
      this.fx.drone(d, 0, 0.572 + 0.428 * deploy + boost * 0.58, true)
      this.cameraLight(d.root.position, t - opening.iris, 0.989 * (1 - settle) + 0.15 * (1 - level))
    }
    c.lookAt(x, y + 0.082 * settle, z + 0.303 - 0.228 * settle)
    this.lens(
      roll,
      fov,
      Math.hypot(dx, dy, dz - 0.316),
      mix(19, 7.53, settle) * (1 - ramp(2.855, pull.hover, t)),
    )
    l.brightness.value = mix(0.499, 0.858, settle)
    l.chroma.value += 2.28 * speed + 0.34 * boost
    l.scatter.value = mix(0.224, 0.81, settle)
    l.rush.value = 0.243 * boost + 0.902 * speed
    l.flash.value = 0.032 * boost + 0.076 * bell(t, 3.279, 0.044)
  }
}
