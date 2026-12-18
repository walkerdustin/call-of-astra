import * as T from 'three'
import { MeshBVH } from 'three-mesh-bvh'
import { clamp, damp, mix, ramp, random } from './math.ts'
import { hinges, rounds, type Anchor } from './shared.ts'
import type { Model } from './assets.ts'
import type { Stage } from './render.ts'
import type { Player } from './player.ts'
import { Vesper } from './vesper.ts'

const spread = random(8221)
const shapes = [
  ['iris', 0, 0, 0.276, 0.185, 0.185, 0.089],
  ['hull', 0, -0.013, -0.012, 0.394, 0.337, 0.426],
  ['rotor', -0.604, 0.065, -0.047, 0.339, 0.183, 0.342],
  ['rotor', 0.604, 0.065, -0.047, 0.339, 0.183, 0.342],
] as const
const slots: Anchor[][] = [
  [
    [0, 2.067, 1.18],
    [-3.867, 2.624, -2.16],
    [3.538, 3.588, -3.419],
  ],
  [
    [-3.661, 2.531, -0.711],
    [2.43, 2.85, 1.384],
    [0.156, 4.2, -4.43],
    [4.677, 2.382, -5.474],
  ],
  [
    [4.175, 3.562, 0.693],
    [-2.514, 2.468, 1.839],
    [-4.831, 3.661, -4.101],
    [0.315, 4.643, -1.331],
    [1.317, 2.236, -4.833],
  ],
]
export const targetCount = rounds.reduce((sum, n) => sum + n, 0)
const scratch = new T.Vector3(),
  localOrigin = new T.Vector3(),
  localDir = new T.Vector3()
const q = new T.Quaternion(),
  temp = new T.Ray(),
  look = new T.Vector3()
const normal = new T.Vector3()
export type DroneStatus = 'idle' | 'dropping' | 'live' | 'out'
export class Target {
  slot: number
  pod: Vesper
  home = new T.Vector3()
  start = new T.Vector3()
  age = 0
  health = 2
  kick = 0
  status: DroneStatus = 'idle'
  visible = false
  constructor(slot: number, stage: Stage, model: Model) {
    this.slot = slot
    this.pod = new Vesper(stage, model)
    this.hide()
  }
  get position() {
    return this.pod.root.position
  }
  hide() {
    this.status = 'idle'
    this.visible = this.pod.root.visible = false
  }
  deploy(wave: number, instant: boolean) {
    this.home.fromArray(slots[wave][this.slot])
    const side = this.home.x < 0 ? -1 : 1
    this.start.set(this.home.x * 0.62 + side * 2.15, 6.278, this.home.z - 0.921)
    this.status = instant ? 'live' : 'dropping'
    this.health = 2
    this.kick = 0
    this.age = instant ? 1.32 : -this.slot * 0.275
    this.position.copy(instant ? this.home : this.start)
  }
  tick(dt: number, time: number, wave: number, eye: T.Vector3, armed: boolean) {
    if (this.status === 'idle' || this.status === 'out') return false
    const age = (this.age += dt)
    this.visible = this.pod.root.visible = age >= 0
    if (!this.visible) return false
    const entered = this.status === 'dropping' && age - dt <= 0
    const arrive = ramp(0, 1.094, age)
    if (age >= 1.094) this.status = 'live'
    const t = time * (1 + wave * 0.251) + this.slot * 2.336
    const pace = (armed ? 0.968 : 0) * [0.34, 1.028, 1.23][wave]
    const p = this.position
    let x = this.home.x + Math.sin(t * 1.371) * pace + Math.sin(t * 0.92) * 0.056
    let y = this.home.y + Math.cos(t * 1.921) * (0.055 + pace * 0.24)
    let z = this.home.z + Math.sin(t * 0.848) * (0.059 + pace * 0.46)
    if (this.slot === 0 && !wave && !armed) {
      x = this.home.x
      y = this.home.y + Math.sin(time * 1.43) * 0.021
      z = this.home.z
    }
    const dx = x - eye.x,
      dz = z - eye.z
    const near = 1 - ramp(0.3, 3.54, Math.hypot(dx, dz))
    x += near * clamp(dx, -1, 1) * 1.138
    z += near * clamp(dz, -1, 1) * 1.14
    y += near * (1.175 + Math.max(0, eye.y - 1.6))
    const shift = 1 - Math.exp(-dt * 11.54)
    const drop = Math.sin(arrive * Math.PI) * (0.241 + 0.047 * this.slot)
    const fraction = age < 1.135 ? 1 : shift
    p.x = mix(p.x, mix(this.start.x, x, arrive), fraction)
    p.y = mix(p.y, mix(this.start.y, y, arrive) - drop, fraction)
    p.z = mix(p.z, mix(this.start.z, z, arrive) + drop * 2.82, fraction)
    look.copy(eye)
    look.y += 0.072 * Math.sin(t * 1.5)
    this.pod.root.lookAt(look)
    const bank = -Math.cos(t * 1.371) * (0.041 + pace * 0.096) + this.kick * 0.248
    this.pod.root.rotateZ(bank)
    this.pod.root.rotateX(-this.kick * 0.245 + drop * 0.552)
    this.pod.root.updateMatrixWorld()
    this.pod.animate(
      time + this.slot,
      1 + Math.sin(t * 3.86) * 0.139,
      1,
      (1 - arrive) * 0.79,
      this.kick,
      bank * 0.52,
    )
    this.kick = damp(this.kick, 0, 15, dt)
    return entered
  }
}

export type Contact = {
  point: T.Vector3
  normal: T.Vector3
  drone: Target | null
  core: boolean
  hull: boolean
  killed: boolean
  score: number
}
export type RangeCue = 'activate' | 'wave' | 'lift' | 'clear' | 'finish'
export interface Results {
  seconds: number
  shots: number
  hits: number
  cores: number
  score: number
  kills: number
  chain: number
  high: number
}
function emptyStats(): Results {
  return { seconds: 0, shots: 0, hits: 0, cores: 0, score: 0, kills: 0, chain: 0, high: 0 }
}
export const accuracy = (s: Results) => (s.shots ? Math.round((s.hits / s.shots) * 100) : 0)
export const grade = (s: Results) =>
  s.score >= 3075 ? 'S' : s.score >= 2560 ? 'A' : s.score >= 1930 ? 'B' : 'C'
export function bonus(s: Results) {
  return Math.round(accuracy(s) * 5 + Math.max(0, 53 - s.seconds) * 18)
}

// Intersect in each drone's local space to allow the rotors to bank during flight.
export function droneHit(ray: T.Ray, root: T.Object3D) {
  q.copy(root.quaternion).invert()
  localOrigin.copy(ray.origin).sub(root.position).applyQuaternion(q)
  localDir.copy(ray.direction).applyQuaternion(q)
  let distance = Infinity,
    core = false,
    hull = false
  for (const [part, x, y, z, rx, ry, rz] of shapes) {
    const a = (localOrigin.x - x) / rx,
      b = (localOrigin.y - y) / ry,
      c = (localOrigin.z - z) / rz
    const u = localDir.x / rx,
      v = localDir.y / ry,
      w = localDir.z / rz
    const len = u * u + v * v + w * w,
      offset = a * u + b * v + c * w
    const discriminant = offset * offset - len * (a * a + b * b + c * c - 1)
    if (discriminant < 0) continue
    const t = (-offset - Math.sqrt(discriminant)) / len
    if (t < 0) continue
    if (part === 'iris') core = true
    if (t >= distance) continue
    distance = t
    hull = part !== 'rotor'
    normal
      .set((a + t * u) / rx, (b + t * v) / ry, (c + t * w) / rz)
      .normalize()
      .applyQuaternion(root.quaternion)
  }
  return { distance, core, hull }
}

export class Drill {
  stats = emptyStats()
  wave = 0
  remaining = 0
  intermission = 0
  done = false
  armed = false
  waveAge = 0
  chainLeft = 0
  targets: Target[] = []
  private obstacles: MeshBVH[]
  private cue: (event: RangeCue, pos?: T.Vector3) => void
  constructor(stage: Stage, room: Model, pod: Model, cue: (event: RangeCue, pos?: T.Vector3) => void) {
    this.cue = cue
    // A compact broad phase for the detailed scenery keeps individual hits cheap.
    this.obstacles = ['hangar', ...hinges.map(h => h.name), 'ruptured']
      .filter(name => room.parts[name])
      .map(name => new MeshBVH(room.parts[name], { targetLeafSize: 14, indirect: true }))
    for (let i = 0; i < Math.max(...rounds); i++) this.targets.push(new Target(i, stage, pod))
  }
  reset() {
    this.stats = emptyStats()
    this.wave = 0
    this.armed = this.done = false
    this.chainLeft = 0
    this.deploy(true)
  }
  private deploy(instant = false) {
    this.remaining = rounds[this.wave]
    this.intermission = 0
    this.waveAge = 0
    this.targets.forEach((t, i) => {
      t.hide()
      if (i < this.remaining) t.deploy(this.wave, instant)
    })
  }
  tick(dt: number, time: number, camera: T.PerspectiveCamera, active: boolean) {
    if (this.done) return
    if (!this.armed && active) {
      this.armed = true
      this.cue('activate')
    }
    if (this.armed) this.stats.seconds += dt
    this.waveAge += dt
    this.chainLeft = Math.max(0, this.chainLeft - dt)
    if (!this.chainLeft) this.stats.chain = 0
    if (this.intermission > 0) {
      this.intermission -= dt
      if (this.intermission <= 0) {
        this.wave++
        this.deploy()
        this.cue('wave')
      }
    }
    for (const t of this.targets) {
      if (t.tick(dt, time, this.wave, camera.position, this.armed)) this.cue('lift', t.position)
    }
  }
  shoot(camera: T.PerspectiveCamera, p: Player): Contact {
    temp.origin.copy(camera.position)
    camera.getWorldDirection(temp.direction)
    const s = this.stats
    // The first shot at rest and all aimed shots follow the physical sight line.
    const sigma = (1 - p.aim) * p.loadout.tuning.hipSpread * (p.spread + 0.61 * p.walking)
    scratch
      .set((spread() - 0.5) * sigma * 2, (spread() - 0.5) * sigma * 2, 0)
      .applyQuaternion(camera.quaternion)
    temp.direction.add(scratch).normalize()
    const hit = this.cast(temp)
    p.fire(spread() * 2 - 1)
    s.shots++
    if (!hit.drone) {
      s.chain = this.chainLeft = 0
      return hit
    }
    s.hits++
    const actor = hit.drone
    actor.kick = 1
    // The heavier round breaks the central housing in one hit. Clipping a
    // rotor still needs a follow-up, and only the iris awards the bonus.
    actor.health -= hit.core || (p.pistol && hit.hull) ? 2 : 1
    if (actor.health <= 0) {
      actor.status = 'out'
      actor.visible = actor.pod.root.visible = false
      s.kills++
      if (hit.core) s.cores++
      s.chain++
      s.high = Math.max(s.high, s.chain)
      hit.killed = true
      hit.score = 100 + (hit.core ? 50 : 0) + 10 * Math.min(5, s.chain - 1)
      s.score += hit.score
      this.chainLeft = 2.725
      this.remaining--
      if (!this.remaining) {
        if (this.wave === rounds.length - 1) {
          s.score += bonus(s)
          this.done = true
          this.cue('finish')
        } else {
          this.intermission = 1.327
          this.cue('clear')
        }
      }
    }
    return hit
  }
  cast(ray: T.Ray): Contact {
    let hit = null
    for (const surface of this.obstacles) {
      const contact = surface.raycastFirst(ray, T.DoubleSide, 0.061, hit?.distance ?? 82)
      if (contact) hit = contact
    }
    let d = hit?.distance ?? 74
    let core = false,
      hull = false,
      target: Target | null = null
    const axis = new T.Vector3()
    axis.copy(hit?.face?.normal ?? ray.direction)
    if (axis.dot(ray.direction) > 0) axis.negate()
    if (ray.direction.y < 0) {
      const floor = -ray.origin.y / ray.direction.y
      if (floor > 0 && floor < d) {
        d = floor
        axis.set(0, 1, 0)
      }
    }
    for (const t of this.targets) {
      if (!t.visible) continue
      const result = droneHit(ray, t.pod.root)
      if (result.distance >= d) continue
      d = result.distance
      core = result.core
      hull = result.hull
      target = t
      axis.copy(normal)
    }
    return {
      point: ray.at(d, new T.Vector3()),
      normal: axis,
      drone: target,
      core,
      hull,
      killed: false,
      score: 0,
    }
  }
}
