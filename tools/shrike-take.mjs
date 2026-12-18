// A single live-simulation take. A few shots intentionally clip the wing,
// followed by an aimed second tap. This shows both reloads in one trial.
import { Operator } from './take.mjs'
import { ramp } from '../src/math.ts'

const timeline = [
  [4.57, 0, 0, 0.471],
  [5.36, 0, 1, 0.499],
  [6.474, 0, 2, 0.796],
  [8.52, 1, 1, 0.446, 0.566],
  [9.671, 1, 0, 0.625],
  [10.394, 1, 2, 0.474, -0.551],
  [11.578, 1, 3, 0.611, 0.587],
  [14.058, 2, 1, 0.663, 0.59],
  [14.936, 2, 2, 0.435],
  [15.832, 2, 3, 0.613, -0.568],
  [18.155, 2, 4, 0.529],
  [19.117, 2, 0, 0.713],
]
const during = (t, a, b) => t >= a && t < b

export class ShrikeRun extends Operator {
  constructor(game) {
    super(game, timeline)
  }
  entry(t) {
    return [
      0.496 * ramp(0.165, 1.988, t) - 0.398 * ramp(2.189, 3.669, t),
      0.042 + 0.076 * ramp(0.215, 1.816, t) - 0.125 * ramp(1.957, 3.387, t) + 0.085 * ramp(3.772, 4.311, t),
    ]
  }
  move(c, i, t) {
    c.select = i === 13 ? 'shrike' : undefined
    c.inspect = i === 48
    c.reload = i === 403
    c.ahead =
      +(during(t, 3.289, 4.212) || during(t, 12.183, 12.878)) -
      +(during(t, 5.697, 6.163) || during(t, 9.411, 10.007) || during(t, 14.618, 15.383))
    c.side =
      +(
        during(t, 4.763, 5.377) ||
        during(t, 7.143, 7.916) ||
        during(t, 10.827, 11.337) ||
        during(t, 16.432, 17.245)
      ) -
      +(
        during(t, 6.234, 6.766) ||
        during(t, 8.925, 9.361) ||
        during(t, 12.881, 13.787) ||
        during(t, 17.975, 18.691)
      )
    c.run = during(t, 3.317, 4.125) || during(t, 12.189, 12.826)
    c.crouch = during(t, 9.456, 10.123) || during(t, 17.602, 18.383)
    c.aim =
      during(t, 4.218, 5.501) ||
      during(t, 6.119, 6.657) ||
      during(t, 8.217, 8.895) ||
      during(t, 10.011, 10.842) ||
      during(t, 11.246, 11.986) ||
      during(t, 13.621, 14.498) ||
      during(t, 15.427, 16.111) ||
      during(t, 17.724, 19.361)
  }
  controls(frame) {
    const c = super.controls(frame)
    const event = this.targets[this.index]
    if (event && c.shoot) {
      const offset = frame - Math.ceil(event.time * 60)
      c.shoot = offset === 0 || offset === 15 || offset === 27
    }
    return c
  }
}
