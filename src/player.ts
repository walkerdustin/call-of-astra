import * as T from 'three'
import { Spring, bell, clamp, damp, ease, mix } from './math.ts'
import { bridge, room, type Block } from './shared.ts'
import { handling, Loadout, pistolReload } from './loadout.ts'
import { turnSpeed, type Controls } from './input.ts'

const radius = 0.321
export const reloadTime = 1.52
export const inspectTime = 2.48
export const interval = handling.kestrel.interval
export type PlayerEvent =
  | 'step'
  | 'stride'
  | 'land'
  | 'up'
  | 'down'
  | 'swap'
  | 'seal'
  | 'ready'
  | 'inspect'
  | 'empty'
  | 'holster'
  | 'draw'
  | 'latch'
  | 'grab'
  | 'seat'
  | 'release'
  | 'check'

/** Resolve the capsule against a block, including the rounded contact at corners. */
export function separate(position: T.Vector3, b: Block) {
  const u = position.x - b.x,
    v = position.z - b.z
  const dx = u - clamp(u, -b.w / 2, b.w / 2),
    dz = v - clamp(v, -b.d / 2, b.d / 2)
  const d = dx * dx + dz * dz
  if (d >= radius * radius) return
  if (d > 1e-10) {
    const factor = radius / Math.sqrt(d) - 1
    position.x += dx * factor
    position.z += dz * factor
  } else if (b.w / 2 - Math.abs(u) < b.d / 2 - Math.abs(v)) {
    position.x = b.x + Math.sign(u || 1) * (b.w / 2 + radius)
  } else position.z = b.z + Math.sign(v || 1) * (b.d / 2 + radius)
}

export class Player {
  position = new T.Vector3()
  velocity = new T.Vector3()
  yaw = 0
  pitch = 0.042
  aim = 0
  aimT = 0
  private aimVelocity = 0
  sprint = 0
  private carryTime = 0
  get carry() {
    return ease(this.carryTime)
  }
  crouch = 0
  stride = 0
  walking = 0
  lastStep = 0
  speed = 0
  swayX = 0
  swayY = 0
  private turnX = 0
  private turnY = 0
  strafe = 0
  climb = 0
  yawImpulse = new Spring(1350, 20)
  pitchImpulse = new Spring(1070, 19)
  impact = new Spring(1180, 17)
  jumpSpring = new Spring(357, 11)
  heel = new Spring(977, 17.42)
  kick = new Spring(1480, 26)
  twist = new Spring(1050, 18)
  readonly loadout = new Loadout()
  get ammo() {
    return this.loadout.ammo
  }
  set ammo(value: number) {
    this.loadout.ammo = value
  }
  get pistol() {
    return this.loadout.pistol
  }
  get reloadTime() {
    return this.pistol ? (this.emptyReload ? pistolReload.empty : pistolReload.tactical) : reloadTime
  }
  reload = 0
  emptyReload = false
  shotAge = 1
  recoilSide = 0
  inspect = 0
  private lowering = 0
  get inspectionWeight() {
    return this.inspect ? 1 - ease(this.lowering) : 0
  }
  cooldown = 0
  muzzle = 0
  spread = 0
  canFire = false
  aiming = false
  moved = false
  private clicks = 0
  private trigger = false
  private blocks: Block[]
  event: (name: PlayerEvent) => void = () => {}
  constructor(blocks: Block[]) {
    this.blocks = blocks.filter(b => (b.y ?? 0) < 1.9)
    this.position.set(0, 0, room.spawnZ)
  }
  releaseTrigger() {
    this.trigger = this.canFire = false
    this.clicks = 0
  }
  reset() {
    this.position.set(0, 0, room.spawnZ)
    this.velocity.setScalar(0)
    this.yaw = 0
    this.pitch = 0.042
    this.aim = this.aimT = this.sprint = this.crouch = this.stride = this.walking = this.lastStep = 0
    this.carryTime = 0
    this.speed = this.swayX = this.swayY = this.strafe = this.climb = 0
    this.turnX = this.turnY = this.aimVelocity = this.lowering = 0
    this.loadout.reset()
    this.emptyReload = false
    this.shotAge = 1
    this.recoilSide = 0
    this.reload = this.inspect = this.cooldown = this.muzzle = this.spread = 0
    this.aiming = this.moved = false
    this.releaseTrigger()
    for (const spring of [
      this.yawImpulse,
      this.pitchImpulse,
      this.impact,
      this.jumpSpring,
      this.heel,
      this.kick,
      this.twist,
    ])
      spring.reset()
  }
  tick(dt: number, c: Controls, sensitivity?: number, finished = false) {
    this.yawImpulse.update(dt)
    this.pitchImpulse.update(dt)
    this.kick.update(dt)
    this.twist.update(dt)
    this.impact.update(dt)
    this.jumpSpring.update(dt)
    this.heel.update(dt)
    const factor = turnSpeed(this.aim, sensitivity)
    const dx = c.dx * factor,
      dy = c.dy * factor
    this.yaw -= dx
    this.pitch = clamp(this.pitch - dy, -1.491, 1.491)
    // Give the hands a little mass while the camera responds immediately.
    this.turnX = clamp(damp(this.turnX, 0, 11.38, dt) + dx * 0.55, -0.094, 0.094)
    this.turnY = clamp(damp(this.turnY, 0, 11.38, dt) + dy * 0.49, -0.083, 0.083)
    this.swayX = damp(this.swayX, this.turnX, 51.2, dt)
    this.swayY = damp(this.swayY, this.turnY, 51.2, dt)
    this.cooldown = this.cooldown > 0 ? this.cooldown - dt : 0
    this.muzzle = Math.max(0, this.muzzle - dt)
    this.shotAge = Math.min(1, this.shotAge + dt)
    const changing = this.loadout.switching
    if (this.loadout.tick(dt, c.select)) {
      this.reload = this.inspect = this.cooldown = this.muzzle = this.spread = this.lowering = 0
      this.aimT = this.aim = this.aimVelocity = 0
      this.shotAge = 1
      this.emptyReload = false
      this.kick.reset()
      this.twist.reset()
      this.event('draw')
    }
    const switching = this.loadout.switching
    if (!changing && switching) this.event('holster')
    const gun = this.loadout.tuning
    this.spread = damp(this.spread, 0, gun.spreadDecay, dt)
    // A real down edge can occur between two frames which both sampled
    // "held". Preserve that edge, including the first click out of a sprint.
    this.clicks = c.pressed || (c.shoot && !this.trigger) ? 0.118 : Math.max(this.clicks - dt, 0)
    this.trigger = c.shoot
    if (!switching && !finished) this.actions(dt, c)
    const ready = !switching || (this.loadout.drawing && this.loadout.equipped > 0.45)
    const aiming = c.aim && !this.reload && ready
    if (aiming !== this.aiming) this.event(aiming ? 'up' : 'down')
    this.aiming = aiming
    const rate = !ready ? -1 / 0.116 : aiming ? 1 / gun.aimIn : -1 / gun.aimOut
    this.aimVelocity = this.aimT === 0 || this.aimT === 1 ? rate : damp(this.aimVelocity, rate, 48.68, dt)
    this.aimT = clamp(this.aimT + dt * this.aimVelocity)
    this.aim = ease(this.aimT)
    const sprinting =
      c.run &&
      c.ahead > 0 &&
      !c.crouch &&
      !c.aim &&
      !c.shoot &&
      !this.clicks &&
      !this.reload &&
      this.cooldown < 0.006
    const sprintRate = sprinting ? gun.sprintRise : gun.sprintDecay
    this.sprint = damp(this.sprint, +sprinting, sprintRate, dt)
    // The pistol makes a much wider swing than the rifle. Ease both ends
    // of that arc without slowing the response of the feet or camera.
    this.carryTime = clamp(this.carryTime + dt * (sprinting ? 1 / 0.181 : -1 / 0.118))
    this.crouch = damp(this.crouch, +c.crouch, 14.7, dt)
    this.move(dt, c)
    this.canFire =
      ((gun.automatic && c.shoot) || this.clicks > 0) &&
      !switching &&
      this.ammo > 0 &&
      !this.reload &&
      this.cooldown <= 0 &&
      (this.pistol ? this.carry < 0.085 : this.sprint < 0.32) &&
      this.inspectionWeight < 0.11
    this.moved = !!(c.shoot || c.ahead || c.side || c.jump)
  }
  private actions(dt: number, c: Controls) {
    if (this.inspect) {
      const interrupt = c.shoot || c.aim || c.reload || c.run || c.inspect
      if (this.lowering || interrupt) {
        // Keep the exact hand pose at the interruption and ease it back
        // while the player transitions to the requested action.
        this.lowering = clamp(this.lowering + dt / 0.123)
        if (this.lowering === 1) this.inspect = this.lowering = 0
      } else {
        const last = this.inspect
        this.inspect += dt
        if (this.pistol && last < 0.861 && this.inspect >= 0.861) this.event('check')
        if (this.inspect >= inspectTime) this.inspect = 0
      }
    } else if (c.inspect && !this.reload && !c.shoot && !c.aim && !c.run && !c.reload && this.ammo) {
      this.inspect = 0.001
      this.event('inspect')
    }
    if (
      !this.reload &&
      ((c.reload && this.ammo < this.loadout.capacity) || (!this.ammo && this.cooldown <= 0))
    ) {
      this.emptyReload = this.ammo === 0
      this.reload = 0.0001
    }
    if (!this.reload) return
    const start = this.reload
    this.reload += dt
    const cross = (t: number) => start < t && this.reload >= t
    if (this.pistol) {
      if (cross(pistolReload.latch)) this.event('latch')
      if (cross(pistolReload.draw)) this.event('grab')
      if (cross(pistolReload.seat)) {
        this.ammo = this.loadout.capacity
        this.event('seat')
        this.impact.kick(0.319)
      }
      if (this.emptyReload && cross(pistolReload.release)) {
        this.event('release')
        this.impact.kick(-0.233)
      }
    } else {
      if (cross(0.162)) this.event('swap')
      if (cross(0.436)) this.event('empty')
      if (cross(1.014)) {
        this.ammo = this.loadout.capacity
        this.event('seal')
        this.impact.kick(0.249)
      }
      if (cross(1.226)) this.event('ready')
    }
    if (this.reload >= this.reloadTime) {
      this.reload = 0
      this.emptyReload = false
    }
  }
  private move(dt: number, c: Controls) {
    const cos = Math.cos(this.yaw),
      sin = Math.sin(this.yaw)
    const speed =
      mix(4.14 + this.sprint * 2.7, this.loadout.tuning.aimedSpeed, this.aim) * (1 - this.crouch * 0.51)
    const scale = speed / Math.max(1, Math.hypot(c.ahead, c.side))
    const vx = (cos * c.side - sin * c.ahead) * scale,
      vz = (-sin * c.side - cos * c.ahead) * scale
    const v = this.velocity,
      p = this.position
    const air = p.y > 0
    const k = air ? 5.3 : c.ahead || c.side ? 16.15 : 20.9
    v.x = damp(v.x, vx, k, dt)
    v.z = damp(v.z, vz, k, dt)
    this.strafe = damp(this.strafe, c.side, 9.25, dt)
    if (!air && c.jump) {
      v.y = 4.79
      this.jumpSpring.kick(-0.61)
      this.event('stride')
    }
    const startX = p.x,
      startZ = p.z
    // Keep sweeps short enough to resolve narrow posts even if a frame was dropped.
    const count = Math.ceil(dt / 0.009)
    for (let i = 0; i < count; i++) {
      const delta = dt / count
      p.x += v.x * delta
      p.z += v.z * delta
      v.y -= 17.9 * delta
      p.y += v.y * delta
      if (p.y <= 0) {
        if (v.y < -1.73) {
          this.jumpSpring.kick(-1.899)
          this.event('land')
        }
        p.y = v.y = 0
      }
      for (const block of this.blocks) separate(p, block)
      if (p.z > room.halfDepth) {
        p.x = clamp(p.x, -bridge.halfWidth + radius, bridge.halfWidth - radius)
      } else p.x = clamp(p.x, -9.048, 9.239)
      p.z = clamp(p.z, -12.848, bridge.end - radius)
    }
    this.speed = Math.hypot(p.x - startX, p.z - startZ) / Math.max(0.0001, dt)
    this.walking = damp(this.walking, air ? 0 : clamp(this.speed / 3.39), 13.3, dt)
    this.climb = damp(this.climb, v.y, 8.13, dt)
    this.stride += (1.432 + this.speed * 0.218) * Math.PI * dt * clamp(this.speed * 1.15) * (air ? 0.087 : 1)
    const foot = Math.floor((this.stride + 0.612) / Math.PI)
    if (foot !== this.lastStep && this.walking > 0.27) {
      this.heel.kick(-0.182 - 0.129 * this.sprint)
      this.event(this.sprint > 0.54 ? 'stride' : 'step')
      this.lastStep = foot
    }
  }
  fire(side: number) {
    this.ammo--
    this.cooldown += this.loadout.tuning.interval
    this.shotAge = 0
    this.recoilSide = side
    this.clicks = 0
    this.canFire = false
    this.muzzle = 0.093
    if (this.pistol) {
      this.spread = clamp(this.spread + 0.697)
      this.pitchImpulse.kick(1.29 - this.aim * 0.394)
      this.yawImpulse.kick(side * 0.422)
      return
    }
    this.spread = clamp(this.spread + 0.442)
    this.kick.kick(1.78 - this.aim * 0.855)
    this.twist.kick(1.176 * side)
    this.pitchImpulse.kick(0.762 - this.aim * 0.33)
    this.yawImpulse.kick(side * 0.288)
  }
  camera(camera: T.PerspectiveCamera, t: number, field = 63, intensity = 1) {
    const amp = this.walking * (1 - 0.634 * this.aim) * intensity
    const roll = -(this.strafe * 0.0139 + Math.sin(this.stride) * 0.0046 * amp) * (1 - this.aim * 0.848)
    const swing = 0.022 * amp * Math.sin(this.stride)
    const bob = amp * (-0.02 * Math.cos(this.stride * 2) + this.heel.value) + this.jumpSpring.value
    const fire = bell(this.muzzle, 0.079, 0.014)
    camera.position.copy(this.position)
    camera.position.x += swing * Math.cos(this.yaw)
    camera.position.z -= swing * Math.sin(this.yaw)
    camera.position.y += 1.67 - 0.564 * this.crouch + bob + 0.0036 * Math.sin(t * 1.997) * (1 - this.aim)
    camera.rotation.set(
      this.pitch + this.pitchImpulse.value + this.impact.value + 0.0019 * fire,
      this.yaw + this.yawImpulse.value,
      roll,
      'YXZ',
    )
    const focus = ease(clamp((this.aimT - 0.028) / 0.972))
    const fov = mix(field + this.sprint * 4.113, field * this.loadout.tuning.aimedFov, focus)
    if (Math.abs(camera.fov - fov) > 0.0001) {
      camera.fov = fov
      camera.updateProjectionMatrix()
    }
    camera.updateMatrixWorld()
  }
}
