// The camera and both weapons follow normal player input throughout. Times
// are relative to the instant the operator crosses into live play.
import { Operator } from './take.mjs'
import { SampledTake } from './sequence.mjs'
import { ramp, mix } from '../src/math.ts'
import { turnSpeed } from '../src/input.ts'

const timeline = [
  // Trigger time, wave, target, tracking lead, rotor offset, second tap in frames.
  [4.02, 0, 0, 0.562],
  [4.96, 0, 1, 0.602, 0.248],
  [6.11, 0, 2, 0.896, -0.256],
  [8.52, 1, 2, 0.536],
  [13.35, 1, 1, 0.717],
  [15.46, 1, 3, 0.607, -0.573, 17],
  [16.82, 1, 0, 0.675, 0.591, 14],
  [19.25, 2, 1, 0.601, -0.57, 19],
  [20.46, 2, 2, 0.569, 0.557, 12],
  [21.54, 2, 3, 0.621, 0.593, 15],
  [22.81, 2, 4, 0.744, -0.536, 20],
  [25.47, 2, 0, 0.907],
]

class DualRun extends Operator {
  constructor(game) {
    super(game, timeline)
  }
  entry(t) {
    return [
      0.53 * ramp(0.16, 1.957, t) - 0.467 * ramp(2.014, 3.519, t),
      0.042 + 0.082 * ramp(0.354, 1.81, t) - 0.133 * ramp(1.998, 3.013, t) + 0.085 * ramp(3.017, 3.537, t),
    ]
  }
  move(c, i, t) {
    const at = (a, b) => t >= a && t < b
    if (i === 535) c.select = 'shrike'
    c.inspect = i === 14 || i === 568
    c.reload = i === 388 || i === 824
    c.ahead =
      +(
        at(2.762, 3.549) ||
        at(12.139, 12.855) ||
        at(17.65, 18.271) ||
        at(22.196, 23.321) ||
        at(24.59, 25.137)
      ) - +(at(5.347, 5.896) || at(6.754, 7.355) || at(9.158, 9.58) || at(14.55, 15.148) || at(20.358, 20.724))
    c.side =
      +(
        at(5.34, 6.17) ||
        at(6.6, 7.621) ||
        at(12.638, 13.305) ||
        at(16.879, 17.521) ||
        at(20.808, 21.925) ||
        at(22.216, 23.789)
      ) -
      +(
        at(4.291, 4.946) ||
        at(8.044, 8.739) ||
        at(9.26, 9.841) ||
        at(13.956, 14.61) ||
        at(15.907, 16.804) ||
        at(19.684, 20.282)
      )
    c.run = at(2.799, 3.476) || at(12.164, 12.805) || at(17.721, 18.236) || at(24.603, 25.142)
    c.jump = i === 1104
    c.crouch = at(5.674, 6.274) || at(16.312, 17.062) || at(21.072, 21.947)
    c.aim =
      at(3.553, 4.286) ||
      at(5.62, 6.358) ||
      at(12.932, 13.559) ||
      at(16.38, 17.243) ||
      at(18.874, 19.71) ||
      at(21.195, 21.923) ||
      at(25.149, 25.69)
  }
  controls(frame) {
    const c = super.controls(frame)
    const t = frame / 60,
      p = this.game.player,
      event = this.targets[this.index]
    if (!event) return c
    // Carry a turn through the magazine changes. The incoming wave and
    // the mountain behind it stay in view when the pistol turns broadside.
    const look = (yaw, pitch) => {
      const factor = turnSpeed(p.aim, this.game.menu.options.sensitivity)
      c.dx = Math.round((p.yaw - yaw) / factor)
      c.dy = Math.round((p.pitch - pitch) / factor)
    }
    const pan = (from, to, yaw, pitch) => {
      if (t < from || t >= to) return
      if (this.lastPan !== from) {
        this.lastPan = from
        this.base = [p.yaw, p.pitch]
      }
      const a = ramp(from, to, t)
      look(mix(this.base[0], yaw, a), mix(this.base[1], pitch, a))
    }
    pan(6.31, 7.379, 0.032, 0.092)
    pan(7.379, 7.976, -0.196, 0.347)
    pan(8.769, 10.629, 0.525, 0.097)
    pan(10.629, 12.628, -0.126, 0.054)
    pan(13.616, 14.852, -0.033, 0.224)
    pan(17.264, 18.617, 0.169, 0.197)
    pan(23.375, 24.561, -0.416, 0.125)
    if (p.pistol && c.shoot) {
      const dt = frame - Math.ceil(event.time * 60)
      c.shoot = dt === 0 || dt === timeline[this.index][5]
    }
    return c
  }
}

export class Showcase extends SampledTake {
  constructor(game, audio) {
    super(game, audio, new DualRun(game), 30)
    this.notes = { shots: [], reloads: [], inspect: [], sprint: [], draw: [] }
    this.previous = {}
  }
  measure(i) {
    const { player: p, drill: d } = this.game
    const name = p.loadout.active,
      now = {
        shots: d.stats.shots,
        reloads: p.reload > 0,
        inspect: p.inspect > 0,
        sprint: p.sprint > 0.81,
        draw: name,
      }
    for (const key of ['reloads', 'inspect', 'sprint', 'draw']) {
      if (now[key] && now[key] !== this.previous[key]) this.notes[key].push([i, name, p.ammo])
    }
    if (d.stats.shots && d.stats.shots !== this.previous.shots) {
      const two = n => +n.toFixed(2)
      this.notes.shots.push([
        i,
        name,
        p.ammo,
        two(p.aim),
        d.stats.hits,
        d.stats.kills,
        d.stats.cores,
        ...[p.position.x, p.position.z, p.yaw, p.pitch].map(two),
      ])
    }
    this.previous = now
  }
  async next(capture = true, fast = false) {
    const g = this.game,
      frame = this.frame++
    await this.audioFrame(frame)
    this.sample(frame, capture, fast)
    this.measure(frame)
    if (g.finished > 1.386) {
      g.end()
      return null
    }
    if (!capture) return
    g.hud.draw(g.player, g.drill, g.time)
    this.g.drawImage(this.screen, 0, 0)
    // Keep the inspection silhouettes clear, restoring the live HUD
    // before each sprint and the first shot with each weapon.
    const t = frame / 60
    this.g.globalAlpha = ramp(2.351, 2.733, t) * (1 - ramp(9.372, 9.753, t) + ramp(11.62, 11.967, t))
    this.g.drawImage(this.hud, 0, 0)
    this.g.globalAlpha = 1
    return this.canvas
  }
}
