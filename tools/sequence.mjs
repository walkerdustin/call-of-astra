// A 120 bpm, single-take run for the trailer. No edits to
// target paths, speeds or scoring. The game receives only ordinary controls.
import { Operator, Take } from './take.mjs'
import { Exposure } from '../src/exposure.ts'
import { ramp } from '../src/math.ts'

const timeline = [
  [2.5, 0, 0, 0.79],
  [3, 0, 1, 0.376],
  [3.5, 0, 2, 0.419],
  [5.5, 1, 0, 0.56, 0.288],
  [6, 1, 2, 0.344],
  [6.5, 1, 3, 0.394],
  [7.25, 1, 1, 0.445],
  [9.5, 2, 1, 0.55],
  [10, 2, 2, 0.37],
  [10.5, 2, 3, 0.41],
  [11, 2, 4, 0.397, -0.307],
  [12, 2, 0, 0.593],
]
class Chase extends Operator {
  move(c, frame, t) {
    const at = (a, b) => t >= a && t < b
    c.inspect = frame === 14
    c.reload = frame === 227
    c.ahead = +(at(1.48, 2.5) || at(7.5, 8.17) || at(11.16, 12.25)) - +(at(4, 4.62) || at(9.92, 10.27))
    c.side =
      +(at(2.87, 3.54) || at(5.89, 6.51) || at(9.68, 10.48) || at(10.89, 11.36)) -
      +(at(2.5, 2.86) || at(4.95, 5.39) || at(8.63, 9.08))
    c.run = at(7.52, 8.12)
    c.crouch = at(6.24, 6.71)
    c.aim = at(2.069, 3.658) || at(5.72, 6.61) || at(9.16, 10.69) || at(11.55, 12.086)
    c.shoot = at(5.5, 5.675) || at(11, 11.125)
  }
  entry(t) {
    return [0.48 * ramp(0.13, 1.66, t), 0.042 + 0.083 * ramp(0.275, 1.65, t)]
  }
}

const shutter = 0.46
const samples = 6

export class SampledTake extends Take {
  constructor(game, audio, operator, audioSeconds) {
    super(game, audio, operator, audioSeconds)
    const scale = Math.max(1, Math.sqrt((innerWidth * innerHeight) / 2950000)) + 1e-8
    this.exposure = new Exposure(game, scale)
    if (this.screen.width !== innerWidth || this.screen.height !== innerHeight) throw Error('Viewport mismatch')
  }
  sample(frame, capture, fast) {
    const g = this.game
    const control = this.operator.controls(frame)
    let step = 0
    const advance = () => {
      // Split the 60 Hz input over a six-sample forward shutter. Preserve the
      // mouse distance and press actions exactly once per output frame.
      const slice = step ? shutter / samples : 1 - (shutter * (samples - 1)) / samples
      const c = { ...control, dx: control.dx * slice, dy: control.dy * slice }
      if (step) {
        c.reload = c.jump = c.inspect = c.pressed = false
        c.select = undefined
      }
      g.advance(frame || step ? slice / 60 : 0, c)
      step++
      return g.time
    }
    if (!capture || fast) {
      for (let s = 0; s < samples; s++) advance()
      if (capture) g.stage.draw(g.time)
    } else this.exposure.capture(samples, advance)
    this.operator.update()
  }
}

export class Sequence extends SampledTake {
  constructor(game, audio) {
    super(game, audio, new Chase(game, timeline))
    // Let the trailer score replace the in-game music. Preserve positional SFX.
    game.sound.settings(0.78, 0, true)
    this.lastShot = 0
    this.shots = []
  }
  async next(capture = true, fast = false) {
    const g = this.game
    const frame = this.frame++
    await this.audioFrame(frame)
    this.sample(frame, capture, fast)
    const { stats } = g.drill
    if (this.lastShot !== stats.shots) {
      this.lastShot = stats.shots
      this.shots.push([
        frame,
        stats.shots,
        stats.kills,
        stats.cores,
        stats.score,
        ...[g.player.position.x, g.player.position.z, g.player.yaw, g.player.pitch].map(n =>
          Number(n.toFixed(2)),
        ),
      ])
    }
    g.hud.draw(g.player, g.drill, g.time)
    if (!capture) return
    this.g.drawImage(this.screen, 0, 0)
    // Let the unobstructed inspection resolve before the HUD comes in.
    this.g.globalAlpha = ramp(1.938, 2.24, frame / 60) * (1 - ramp(12.23, 12.46, frame / 60))
    this.g.drawImage(this.hud, 0, 0)
    this.g.globalAlpha = 1
    return this.canvas
  }
}
