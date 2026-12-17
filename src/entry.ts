import * as T from 'three'
import { bell, mix, ramp } from './math.ts'
import { hinges, opening, pull, room } from './shared.ts'
import { track } from './track.ts'
import { BreachKit, strike } from './kit.ts'
import type { Stage } from './render.ts'
import type { Player } from './player.ts'
import type { Weapon } from './weapon.ts'
import type { Effects } from './effects.ts'
import type { Model } from './assets.ts'

// Camera position, pitch, yaw, roll, vertical field. All positions are in
// hangar space. The approach, cover and return pass share one continuous rail.
const outside = track(
  [0, -1.05, 1.582, 23.577, 0.238, 0.574, -0.082, 64.7],
  [0.269, -0.947, 1.661, 23.219, 0.189, 0.231, -0.053, 63.213],
  [0.607, -0.659, 1.67, 22.764, 0.109, -0.062, 0.018, 57.143],
  [0.878, -0.511, 1.608, 22.381, 0.08, -0.093, 0.024, 52.64],
  [1.01, -0.414, 1.614, 22.173, 0.078, -0.084, 0.018, 50.332],
)
const cross = track(
  [pull.join, 0.497, 1.927, 15.954, 0.019, 0.043, 0.039, 67],
  [3.603, 0.213, 1.622, 20.902, 0.058, 0.027, -0.036, 65.53],
  [3.83, -0.231, 1.548, 21.525, 0.079, -0.04, 0.017, 63.88],
  [4.181, -0.187, 1.585, 19.826, 0.083, -0.067, 0.05, 65.27],
  [4.635, 0.117, 1.633, 17.114, 0.012, -0.079, -0.057, 63.01],
  [4.978, 0.415, 1.604, 15.195, -0.113, 0.059, 0.004, 58.98],
  [5.146, 0.494, 1.538, 14.843, -0.182, 0.207, 0.048, 54.613],
  [5.336, 0.477, 1.502, 14.801, -0.213, 0.284, 0.037, 49.572],
  [opening.plant, 0.436, 1.496, 14.687, -0.224, 0.28, -0.022, 48.84],
  [5.722, 0.414, 1.489, 14.698, -0.226, 0.267, -0.051, 48.66],
  [5.981, 0.428, 1.502, 14.753, -0.224, 0.254, -0.046, 49.544],
  [6.207, 0.522, 1.53, 14.922, -0.196, 0.257, 0.012, 53.174],
  [6.484, 0.933, 1.558, 15.81, -0.129, 0.334, 0.084, 59.731],
  [6.839, 1.659, 1.441, 16.912, -0.064, 0.437, 0.067, 63.564],
  [7.187, 2.184, 1.339, 17.503, -0.012, 0.476, -0.047, 57.776],
  [7.457, 2.307, 1.304, 17.542, -0.001, 0.492, -0.043, 55.551],
  [7.653, 2.317, 1.317, 17.516, 0.044, 0.545, -0.073, 57.08],
  [opening.blast, 2.297, 1.314, 17.465, 0.056, 0.552, -0.079, 58.73],
  [7.96, 2.389, 1.207, 17.603, 0.128, 0.518, 0.008, 65.278],
  [8.276, 2.348, 1.241, 17.589, 0.064, 0.572, -0.054, 62.576],
  [8.656, 2.153, 1.346, 17.464, 0.071, 0.562, -0.037, 60.229],
  [9.043, 1.234, 1.557, 16.691, 0.043, 0.359, -0.02, 65.31],
  [9.511, 0.288, 1.598, 14.378, 0.037, 0.086, 0.041, 67.288],
  [9.812, -0.035, 1.613, 12.554, 0.073, -0.039, 0.016, 65.433],
  [10.276, -0.108, 1.647, 10.872, 0.068, -0.024, -0.027, 61.78],
  [10.67, -0.021, 1.669, 10.342, 0.038, 0.006, 0.003, 62.792],
  [opening.end, 0, 1.67, room.spawnZ, 0.042, 0, 0, 63],
)
const here = new T.Vector3(),
  orient = new T.Quaternion(),
  angles = new T.Euler(0, 0, 0, 'YXZ')
const handoff = (t: number) => ramp(10.167, opening.end, t)

export class Entry {
  private stage: Stage
  private fx: Effects
  private player: Player
  private gun: Weapon
  private kit: BreachKit
  private broken = false
  constructor(s: Stage, fx: Effects, player: Player, weapon: Weapon, asset: Model) {
    this.stage = s
    this.fx = fx
    this.player = player
    this.gun = weapon
    this.kit = new BreachKit(s, asset, weapon)
  }
  reset() {
    this.kit.hide()
    this.broken = false
    for (const leaf of this.stage.leaves) leaf.rotation.y = 0
    this.stage.damageDoor(1)
    this.fx.fallout.at(3)
    this.stage.post.look.plumeAge.value = -1
  }
  doors(t: number) {
    const age = t - opening.blast
    this.fx.fallout.at(age)
    for (const [index, hinge] of hinges.entries()) {
      const a = Math.max(0, age - 0.019 * (1 - index))
      const swing = 1 - (1 - ramp(0, 0.381 + 0.058 * index, a)) ** 2
      const hit = Math.max(0, a - 0.246)
      const bounce = hit ? 0.133 * Math.sin(23.74 * hit) * Math.exp(-5.319 * hit) : 0
      this.stage.leaves[index].rotation.y = hinge.angle * (swing - 1 + bounce)
    }
    const heat = age > 0 ? Math.exp(-age * 1.466) * (1 - ramp(2, 3.2, age)) : 0
    this.stage.damageDoor(ramp(0, 0.046, age), heat)
    this.stage.post.look.plumeAge.value = age
    if (age >= 0 && !this.broken) {
      this.broken = true
      this.fx.breach(opening.blast, strike)
    }
  }
  pov(t: number, field: number) {
    const { stage: s, player: p, gun, fx } = this,
      c = s.camera
    const start = t < opening.iris,
      blend = start ? 1 : ramp(pull.join, pull.run, t)
    const [x, y, z, rx, ry, rz, fov] = start ? outside(t) : cross(t)
    const landing = bell(t, 5.155, 0.096),
      slap = bell(t, 5.584, 0.049)
    const stop = handoff(t)
    const age = t - opening.blast
    // Close the impulse envelopes completely before handing the lens to
    // the player, including when a custom field of view is selected.
    const shock = age < 0 ? 0 : Math.exp(-age * 5.61) * (1 - stop)
    const blast = age < 0 ? 0 : Math.exp(-age * 15.46) * (1 - stop)
    const pace = start
      ? 0.327
      : ramp(3.509, 3.944, t) * (1 - ramp(4.895, 5.287, t)) +
        0.672 * ramp(6.142, 6.51, t) * (1 - ramp(6.817, 7.26, t)) +
        ramp(8.569, 9.085, t) * (1 - ramp(9.941, 10.767, t))
    const stride = start
      ? t * 6.858 - 1.727
      : t < 6
        ? (t - 3.791) * 9.59
        : t < 8
          ? (t - 6.517) * 8.046
          : (t - 8.983) * 9.322
    const bob = Math.cos(stride * 2)
    const lean = Math.sin(stride)
    const recoil = shock * Math.sin(age * 27.3)
    const pulse = 0.018 * shock * Math.sin(age * 152) + 0.006 * slap
    here.set(
      x + lean * pace * 0.042 + pulse + 0.047 * recoil,
      y +
        pace * (-0.036 * bob + 0.008 * lean) -
        0.034 * landing -
        0.011 * slap -
        0.064 * recoil +
        0.0036 * Math.sin(t * 1.997) * stop,
      z + 0.016 * pace * Math.sin(stride * 2) + 0.133 * recoil + 0.018 * slap,
    )
    orient.setFromEuler(
      angles.set(
        rx - 0.013 * pace * bob - 0.012 * landing + 0.023 * slap + 0.071 * recoil + pulse,
        ry + 0.014 * pace * lean + 0.032 * recoil + shock * 0.023 * Math.cos(age * 99.35),
        rz +
          0.036 * pace * Math.cos(stride + 0.179) -
          0.038 * landing +
          0.014 * slap +
          0.054 * recoil +
          pulse * 1.086,
      ),
    )
    c.position.lerp(here, blend)
    c.quaternion.slerp(orient, blend)
    c.fov = mix(c.fov, mix(fov, field, stop) + 3.46 * recoil, blend)
    c.updateProjectionMatrix()
    c.updateMatrixWorld()
    p.walking = pace
    // Keep the optic above the lower matte during the two sprints.
    p.sprint = start ? 0.086 : pace * 0.711
    p.stride = stride
    const equip = start
      ? 0.683 + 0.317 * ramp(-0.132, 0.547, t)
      : ramp(3.524, 3.955, t) * (1 - ramp(4.451, 5.073, t)) + ramp(8.364, 9.158, t)
    s.hands.visible = equip > 0.001
    if (s.hands.visible) {
      gun.pose(s, t, p, equip)
      const holster = ramp(4.439, 4.84, t) * (1 - ramp(8.346, 8.898, t))
      const ready = bell(t, 10.293, 0.208) * (1 - ramp(10.592, opening.end, t))
      gun.root.rotation.z += 0.408 * holster - 0.326 * ready
      gun.root.position.x += 0.198 * holster
      gun.root.position.z -= 0.032 * ready
      gun.root.rotation.y += 0.191 * ready
    }
    this.kit.frame(t, fx)
    this.light(t, blend, shock, blast)
  }

  private light(t: number, blend: number, shock: number, blast: number) {
    const s = this.stage,
      l = s.post.look,
      u = s.shared
    const age = t - opening.blast,
      open = t < opening.iris
    const focus = ramp(4.843, 5.252, t) * (1 - ramp(6.142, 6.736, t))
    const remote = ramp(6.946, 7.132, t) * (1 - ramp(7.363, 7.584, t))
    const stop = handoff(t)
    const rack = ramp(3.35, 3.713, t)
    l.fade.value = open ? 1 - ramp(0, 0.098, t) : 0
    l.scatter.value = mix(l.scatter.value, 0.523 + 0.127 * stop, blend)
    l.brightness.value = mix(l.brightness.value, 0.808 - 0.126 * shock + 0.048 * stop + 0.032 * focus, blend)
    l.aperture.value = open
      ? 4.3
      : mix(4.3, 1.3, rack) * ramp(pull.join, 3.525, t) * (1 - stop) + focus * 5.7 + remote * 8.75
    const distance = Math.max(0.417, s.camera.position.z - strike.z - 0.058)
    const pack = mix(0.286, distance, ramp(5.312, 5.547, t))
    l.focus.value = open ? 8.97 : mix(mix(12, mix(distance, pack, ramp(4.861, 5.142, t)), rack), 0.267, remote)
    l.chroma.value += 1.973 * shock + bell(t, 5.579, 0.052) * 0.475
    l.rush.value += 0.428 * shock + 0.26 * bell(t, 9.533, 0.29)
    l.shock.value = age > 0 && age < 0.466 ? age / 0.466 : 0
    l.flash.value = 0.323 * blast
    l.blur.value = 3.155 * shock
    const indicator = (0.327 + 0.63 * bell(t % 0.824, 0.249, 0.144)) * (1 - ramp(7.793, 8.666, t))
    u.impulsePos.value[0].set(1.278, 1.95, 14.89)
    u.impulseColor.value[0].set(0.713, 0.036, 0.007).multiplyScalar(indicator)
    if (age >= 0 && age < 1.53) {
      const spill = 12.63 * Math.exp(-age * 5.944) * (1 - ramp(1.11, 1.53, age))
      u.impulsePos.value[0].set(0.224, 1.628, 14.992)
      u.impulseColor.value[0].set(spill, spill * 0.241, spill * 0.031)
    }
    if (t > 4.49 && t < 6.823) {
      u.impulsePos.value[3].set(0.032, 1.747, 14.723)
      u.impulseColor.value[3].set(0.297, 0.439, 0.586).multiplyScalar(focus)
    }
  }
}
