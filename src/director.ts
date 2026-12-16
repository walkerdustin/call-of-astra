import * as T from 'three'
import { bell, mix, ramp } from './math.ts'
import type { Stage } from './render.ts'
import type { Effects } from './effects.ts'
import type { Player } from './player.ts'
import type { Drill } from './drill.ts'
import type { Weapon } from './weapon.ts'
import type { Vesper } from './vesper.ts'
import { room } from './shared.ts'

// Hard cuts and the final flash are locked to the same 60 Hz timecode as the mix.
export const cuts = [0, 63 / 60, 134 / 60, 207 / 60, 254 / 60, 5] as const
const shoot = cuts[4]
const burst = new T.Vector3(0, 2.053, 5.619)
const temp = new T.Vector3()
const key = new T.Vector3(3.964, 3.407, -6.217)
const offsets = [-0.19, 0.356, -0.75, 0.65, -0.911]

export class Director {
  private stage: Stage
  private fx: Effects
  private player: Player
  private gun: Weapon
  private drill: Drill
  private star: Vesper
  private shot = false
  private take = -1
  private last = -1
  constructor(stage: Stage, fx: Effects, p: Player, w: Weapon, drill: Drill) {
    this.stage = stage
    this.fx = fx
    this.player = p
    this.gun = w
    this.drill = drill
    this.star = drill.targets[4].pod
  }
  reset() {
    this.shot = false
    this.take = this.last = -1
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
  // Returns the time of the particle simulation, including the final speed ramp.
  frame(t: number, field = 63) {
    const s = this.stage,
      c = s.camera,
      l = s.post.look
    const index = t < cuts[1] ? 0 : t < cuts[2] ? 1 : t < cuts[3] ? 2 : 3
    if (t < this.last) this.reset()
    const fresh = index !== this.take
    this.take = index
    this.last = t
    const after = Math.max(0, t - shoot)
    const clock = t - after + after * (0.343 + after * 0.351)
    const u = (t - cuts[index]) / (cuts[index === 3 ? 5 : index + 1] - cuts[index])
    this.resetLook()
    const film = 1 - ramp(4.54, 5, t)
    l.cinema.value = film
    l.bars.value = 0.119 * film
    l.vignette.value = 0.262 + 0.282 * film
    l.chroma.value = 0.11 + film * 0.67
    if (fresh) {
      this.fx.reset()
      for (const a of this.drill.targets) a.pod.root.visible = false
    }
    s.hands.visible = index === 3
    this.star.root.visible = t < shoot
    this.fx.begin(clock)
    if (index === 0) this.wake(t, u)
    else if (index === 1) this.launch(t, u, fresh)
    else if (index === 2) this.pursuit(t, u)
    else this.trigger(t, u, clock, field)
    this.fx.finish(clock)
    c.updateMatrixWorld()
    return clock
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
    d.animate(t, 0.004 + activate * (0.623 + surge * 2.444) + 0.271 * bell(t, 0.224, 0.029), open, 0.765)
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
        c.position.distanceTo(temp.copy(key).add(new T.Vector3(0, 0, 0.316))) -
          0.061 * (1 - ramp(0.0, 0.254, t)),
      ),
      19,
    )
    l.brightness.value = 0.291 + 0.208 * activate
    l.chroma.value += surge * 3.646
    l.flash.value = 0.103 * surge
    l.fade.value = 1 - ramp(0, 0.064, t)
    l.rush.value = surge * 0.49
    l.scatter.value = 0.224
    this.fx.drone(d, 4, activate * (0.573 + 1.654 * surge), true)
    this.cameraLight(key, t, 0.36 + activate * 0.629 + surge * 1.33)
  }
  private launch(t: number, u: number, fresh: boolean) {
    const s = this.stage,
      c = s.camera,
      l = s.post.look,
      d = this.star
    const unfold = ramp(0.039, 0.498, u)
    const thrust = ramp(0.552, 1.14, u)
    const impact = bell(u, 0.382, 0.082)
    if (fresh) {
      for (const side of [-1, 1]) {
        const source = new T.Vector3(key.x + side * 0.664, key.y + 0.062, key.z - 0.011)
        this.fx.ricochet(cuts[1] + 0.392, source, new T.Vector3(side, 0.047, 0.08), 1.127, true)
      }
    }
    d.root.position.copy(key)
    d.root.position.z += thrust * 2.53
    d.root.position.y += 0.07 * Math.sin(u * 6.28) - thrust * 0.916
    d.root.position.x -= 0.754 * thrust
    d.root.rotation.set(
      0.049 + 0.233 * thrust,
      -0.56 + unfold * 0.426,
      -0.184 + 0.243 * unfold + thrust * 0.219,
    )
    d.animate(t, 1.12 + impact, 1, 1 - unfold, 0.0, thrust * 0.299)
    c.position
      .copy(key)
      .add(temp.set(-1.682 + u * 1.325, -0.621 + 0.573 * u - thrust * 0.53, 1.256 + u * 1.412 + thrust * 0.186))
    c.lookAt(d.root.position.x, d.root.position.y - 0.035, d.root.position.z + 0.123)
    this.lens(
      0.139 - u * 0.214 + 0.015 * Math.sin(t * 158) * impact,
      34.77 + u * 13.222,
      c.position.distanceTo(d.root.position) - 0.179,
      13.364,
    )
    l.brightness.value = 0.71
    l.rush.value = 0.94 * thrust
    l.chroma.value += thrust * 6.7
    l.scatter.value = 0.612
    l.flash.value = 0.065 * impact
    this.fx.drone(d, 4, 1, true)
    this.cameraLight(d.root.position, t, 0.316 + impact * 0.661)
    for (let i = 0; i < 14; i++) {
      const side = i % 2 ? 1 : -1,
        q = (i + 1) / 14
      temp.copy(key)
      temp.x += side * (0.537 + u * q * 0.97)
      temp.y -= 0.088 + u * (0.87 + 0.322 * q)
      temp.z += q * 0.13
      this.fx.batch.add(
        temp,
        0.371 + u * 1.42,
        0.482 + u * 1.43,
        3,
        0.49,
        0.59,
        0.63,
        (1 - u) * ramp(0, 0.274, u) * 0.51,
        i + u,
      )
    }
  }
  private pursuit(t: number, u: number) {
    const s = this.stage,
      c = s.camera,
      l = s.post.look,
      d = this.star
    const acceleration = u * u * u
    d.root.position.set(
      mix(-1.511, 0.354, u),
      1.254 + u * 0.856 - 0.291 * Math.sin(u * Math.PI),
      -5.22 + u * 9.739 + acceleration * 0.972,
    )
    d.root.rotation.set(
      -0.072 - 0.162 * Math.sin(PI * u),
      0.213 - 0.236 * u,
      -0.41 * Math.cos(PI * u) - 0.206 * acceleration,
    )
    d.animate(t, 1.118, 1, 0, 0, 0.181)
    c.position.set(
      mix(0.435, 0.134, u),
      0.387 + 1.516 * u * u,
      d.root.position.z + 4.366 - 1.566 * u - 1.796 * acceleration,
    )
    c.lookAt(
      d.root.position.x + 0.557 * (1 - u),
      d.root.position.y + 0.214 * Math.cos(6.281 * u),
      d.root.position.z + 0.19,
    )
    this.lens(
      -0.206 + 0.348 * u + acceleration * 0.167,
      51.25 - 16.35 * u,
      c.position.distanceTo(d.root.position) - 0.146,
      8.284,
    )
    l.brightness.value = 0.868
    l.rush.value = 0.34 + 0.658 * acceleration
    l.scatter.value = 1.011
    l.chroma.value += u * 1.771
    for (let i = 0; i < 2; i++) {
      const pod = this.drill.targets[i].pod
      pod.root.visible = true
      pod.root.position.copy(d.root.position).add(temp.set(i ? 2.871 : -2.812, 1.51 + (i ? 0.77 : 0), -2.67))
      pod.root.rotation.set(-0.011, i ? -0.3 : 0.15, i ? -0.417 : 0.429)
      pod.animate(t + i, 0.97)
      this.fx.drone(pod, i)
    }
    this.fx.drone(d, 4, 1, true)
    this.cameraLight(d.root.position, t, 0.311)
  }
  private trigger(t: number, u: number, clock: number, field: number) {
    const s = this.stage,
      c = s.camera,
      l = s.post.look,
      d = this.star,
      p = this.player
    s.telemetry.refresh(clock)
    const phase = ramp(cuts[3], shoot, t)
    const elapsed = Math.max(0, clock - shoot)
    const recoil = t >= shoot ? Math.sin(31 * elapsed) * Math.exp(-15.27 * elapsed) : 0
    const peak = bell(t, shoot + 0.019, 0.047)
    const settle = ramp(4.42, 5, t)
    const lock = ramp(3.484, 4.117, t)
    c.position.set(
      0.079 * (1 - settle),
      1.657 - 0.077 * (1 - lock) + 0.013 * settle,
      room.spawnZ + 0.264 * (1 - lock),
    )
    c.rotation.set(
      0.092 - 0.05 * lock + 0.057 * recoil,
      -0.099 * (1 - lock) + 0.009 * recoil,
      0.088 * (1 - lock) + 0.033 * recoil,
      'YXZ',
    )
    this.lens(
      0.088 * (1 - lock) + 0.033 * recoil,
      mix(mix(65, 60, lock), field, settle),
      4.439,
      2.9 * (1 - settle),
    )
    l.brightness.value = 0.856
    l.rush.value = (1 - lock) * 0.38 + 0.723 * peak
    l.chroma.value += 3.413 * peak
    l.flash.value = 0.246 * peak
    l.shock.value = t > shoot && t < shoot + 0.433 ? (t - shoot) / 0.433 : 0
    p.kick.value = 0.069 * recoil
    p.twist.value = -0.038 * recoil
    p.muzzle = Math.max(0, t >= shoot ? 0.093 - elapsed : 0)
    p.ammo = 32
    this.gun.pose(s, t, p, ramp(3.432, 3.931, t))
    const roll = bell(t, 3.812, 0.2)
    this.gun.root.rotation.z -= 0.422 * roll
    this.gun.root.rotation.y += 0.207 * roll
    this.gun.root.position.z -= 0.066 * roll
    if (t < shoot) {
      d.root.position.copy(burst).add(temp.set(1.37 * (1 - phase), 0.816 * (1 - phase), -1.739 * (1 - phase)))
      d.root.rotation.set(0.1, 0.171 * (phase - 1), 0.611 * (1 - phase) - 0.153)
      d.animate(t, 1.143)
      this.fx.drone(d, 4, 1, true)
    } else if (!this.shot) {
      this.shot = true
      this.fx.pulse(shoot, this.gun.tip, 0, burst)
      d.root.position.copy(burst)
      d.root.rotation.set(0.1, 0, -0.153)
      this.fx.explode(shoot, d, 1.309)
    }
    for (let i = 0; i < 3; i++) {
      const actor = this.drill.targets[i],
        pod = actor.pod
      pod.root.visible = true
      pod.root.position.copy(actor.home)
      pod.root.position.x += offsets[i] * (1 - u)
      pod.root.position.y += 1.36 * (1 - u)
      pod.root.position.z -= (1 - u) * 3.411
      pod.root.lookAt(c.position)
      pod.animate(t + i)
      this.fx.drone(pod, i)
    }
  }
}
const PI = Math.PI
