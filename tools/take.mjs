// Browser-side input choreography for a continuous gameplay capture.
// Only controls enter Game.play. Pose, spread, impacts and score are simulated.
import { introSeconds } from '../src/shared.ts'
import { idle, turnSpeed } from '../src/input.ts'
import { clamp, ease, mix, ramp } from '../src/math.ts'

const timeline = [
  // Seconds, wave, target, time spent panning, optional offset on the first pulse
  [3.32, 0, 0, 0.894],
  [4.015, 0, 1, 0.492],
  [5.44, 0, 2, 0.87],
  [7.871, 1, 1, 0.58, 0.39],
  [9.015, 1, 3, 0.62],
  [9.694, 1, 2, 0.48],
  [11.27, 1, 0, 0.76, -0.331],
  [13.682, 2, 1, 0.61],
  [14.372, 2, 2, 0.44],
  [15.693, 2, 3, 0.759],
  [16.423, 2, 4, 0.498, -0.24],
  [18.05, 2, 0, 0.91],
]
const between = (t, a, b) => t >= a && t < b
const within = (t, intervals) => intervals.some(([a, b]) => between(t, a, b))
const turn = (from, to, u) => from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * u

export class Operator {
  index = 0
  pivot = null
  constructor(game, track = timeline) {
    this.game = game
    this.targets = track.map(([time, wave, slot, pan, offset = 0]) => ({ time, wave, slot, pan, offset }))
  }

  move(c, frame, t) {
    c.inspect = frame === 28
    c.reload = frame === 350
    c.ahead =
      +within(t, [
        [2.18, 3.33],
        [11.8, 12.475],
      ]) -
      +within(t, [
        [6.18, 6.51],
        [10.64, 11.31],
        [14.49, 15.11],
      ])
    c.side =
      +within(t, [
        [4.26, 5.25],
        [5.77, 6.49],
        [9.55, 10.43],
        [12.68, 13.43],
        [15.22, 15.96],
      ]) -
      +within(t, [
        [3.47, 4.14],
        [6.884, 7.85],
        [8.46, 9.331],
        [16.06, 16.76],
      ])
    c.run = between(t, 11.81, 12.433)
    c.crouch = between(t, 8.85, 9.55)
    c.aim = within(t, [
      [2.879, 4.267],
      [5.034, 5.677],
      [8.615, 10.073],
      [13.361, 14.546],
      [15.332, 16.716],
      [17.608, 18.369],
    ])
    c.shoot = within(t, [
      [7.871, 8.163],
      [11.27, 11.507],
      [16.423, 16.583],
    ])
  }

  entry(t) {
    return [
      0.456 * ramp(0.231, 1.85, t) - 0.157 * ramp(1.94, 2.77, t),
      0.042 + 0.065 * ramp(0.48, 1.763, t) - 0.102 * ramp(1.82, 2.69, t),
    ]
  }

  controls(frame) {
    const t = frame / 60
    const c = idle()
    const { player: p, drill } = this.game
    if (drill.done) return c
    const event = this.targets[this.index]
    if (!event) throw Error('Trial did not finish')
    const { slot, wave, time, pan, offset } = event
    const action = drill.targets[slot]
    const ready = wave === drill.wave && action.visible
    this.move(c, frame, t)
    c.shoot ||= t >= time && ready
    let yaw = p.yaw,
      pitch = p.pitch
    if (t < time - pan) {
      if (this.index === 0) {
        const [x, y] = this.entry(t)
        yaw = x
        pitch = y
      } else if (!ready && t > this.targets[this.index - 1].time + 0.27) {
        const amt = 1 - Math.exp((-1 / 60) * 2.85)
        yaw = mix(p.yaw, wave === 1 ? -0.039 : 0.086, amt)
        pitch = mix(p.pitch, wave === 1 ? 0.147 : 0.118, amt)
      } else {
        yaw += Math.sin(t * 7.8) * 0.00063
        pitch += Math.cos(t * 7.3) * 0.00052
      }
    } else if (ready) {
      if (!this.pivot) this.pivot = { yaw, pitch, t }
      const q = action.position
      const d = q.clone().sub(this.game.stage.camera.position)
      const dist = Math.hypot(d.x, d.z)
      const u = clamp((t - this.pivot.t) / (time - this.pivot.t - 0.061))
      const weight = ease(u) + 0.045 * Math.sin(u * Math.PI) ** 2
      const a = offset * (1 - ramp(time, time + 0.257, t)) + 0.048 * Math.cos(t * 9.169)
      const swing = Math.sin(u * Math.PI)
      yaw = turn(this.pivot.yaw, Math.atan2(-d.x, -d.z) + Math.atan2(a, dist), weight)
      pitch =
        turn(this.pivot.pitch, Math.atan2(d.y, dist), weight) +
        0.034 * swing * (slot % 2 ? 1 : -1) +
        0.004 * weight * Math.sin(13 * t)
      if (t > time + 0.571) throw Error('Could not clear wave ' + wave + ' target ' + slot + ' at ' + t)
    }
    const factor = turnSpeed(p.aim, this.game.menu.options.sensitivity)
    c.dx = Math.round((p.yaw - yaw) / factor)
    c.dy = Math.round((p.pitch - pitch) / factor)
    return c
  }

  update() {
    if (this.game.drill.stats.kills > this.index) {
      this.index++
      this.pivot = null
    }
  }
}

export class Take {
  constructor(game, sound, operator = new Operator(game), audioSeconds = 24) {
    this.game = game
    this.operator = operator
    const { stage, sound: mix } = game
    if (sound) {
      const ctx = (this.audio = new OfflineAudioContext(2, 48000 * audioSeconds, 48000))
      mix.connect(ctx)
      game.mix()
    }
    this.canvas = document.createElement('canvas')
    this.canvas.width = innerWidth
    this.canvas.height = innerHeight
    this.g = this.canvas.getContext('2d', { alpha: false, willReadFrequently: true })
    this.g.imageSmoothingQuality = 'high'
    this.screen = stage.renderer.domElement
    this.hud = document.querySelector('#hud')
    this.state = []
    this.frame = 0
  }
  async start(continuation = false) {
    if (this.audio) {
      const pause = this.audio.suspend(0)
      this.mix = this.audio.startRendering()
      await pause
    }
    const g = this.game
    g.menu.show(null)
    g.director.reset()
    g.time = 0
    if (continuation) {
      // Carry the simulation clock and atmospheric motion across the cut.
      for (let i = 0; i <= introSeconds * 60; i++) g.time = g.director.frame(i / 60)
    }
    g.start(continuation)
  }
  async audioFrame(i) {
    if (this.audio && i) {
      // Suspend at each frame boundary so that audio events use the Web Audio
      // clock, independently of how long it takes to encode a frame of video.
      const pause = this.audio.suspend(i / 60)
      await this.audio.resume()
      await pause
    }
  }
  async next(capture) {
    const g = this.game
    const i = this.frame++
    await this.audioFrame(i)
    const control = this.operator.controls(i)
    g.play(1 / 60, control)
    this.operator.update()
    const s = g.drill.stats,
      p = g.player
    if (i % 30 === 0 || control.shoot)
      this.state.push([
        i,
        s.shots,
        s.hits,
        s.kills,
        s.cores,
        ...[p.position.x, p.position.z, p.yaw, p.pitch, p.aim].map(x => +x.toFixed(2)),
      ])
    if (g.mode === 'report') return { done: true, stats: s, log: this.state }
    if (!capture) return {}
    this.g.drawImage(this.screen, 0, 0, this.canvas.width, this.canvas.height)
    if (!this.hud.hidden) this.g.drawImage(this.hud, 0, 0, this.canvas.width, this.canvas.height)
    const data = this.canvas.toDataURL(capture === 'jpeg' ? 'image/jpeg' : 'image/png', 0.965)
    return { image: data.slice(data.indexOf(',') + 1) }
  }
  async sound() {
    await this.audio.resume()
    const stereo = await this.mix
    const samples = new Float32Array(stereo.length * 2)
    for (let i = 0; i < 2; i++) {
      const ch = stereo.getChannelData(i)
      for (let j = 0; j < ch.length; j++) samples[j * 2 + i] = ch[j]
    }
    return new Uint8Array(samples.buffer).toBase64()
  }
}
