import type { Vector3 } from 'three'
import { file } from './files.ts'
import type { Contact, Drill, RangeCue } from './drill.ts'
import type { Player, PlayerEvent } from './player.ts'
import { clamp, ramp } from './math.ts'
import { room } from './shared.ts'

const clips = [
  'pulse0',
  'pulse1',
  'pulse2',
  'pulse3',
  'shrike0',
  'shrike1',
  'shrike2',
  'shrike3',
  'brass0',
  'brass1',
  'holster',
  'draw',
  'check',
  'latch',
  'grab',
  'seat',
  'release',
  'close',
  'lock',
  'chip0',
  'chip1',
  'chip2',
  'core',
  'kill',
  'burst',
  'hit',
  'foot0',
  'foot1',
  'foot2',
  'foot3',
  'foot4',
  'land',
  'up',
  'down',
  'swap',
  'empty',
  'seal',
  'ready',
  'inspect',
  'lift',
  'rotor',
  'deck',
  'wind',
  'ice0',
  'ice1',
  'ice2',
  'ice3',
  'ice4',
  'intro',
  'score',
  'pa-complete',
  'pa-last',
  'pa-second',
  'nav',
  'accept',
  'wave',
  'clear',
  'finish',
  'rupture0',
  'rupture1',
] as const
type Clip = (typeof clips)[number]
type Voice = { source: AudioBufferSourceNode; gain: GainNode; pan: StereoPannerNode }
const randomRate = (amount = 0.055) => 1 + (Math.random() - 0.5) * 2 * amount
const position = (p: Player, at: Vector3) => {
  const dx = at.x - p.position.x,
    dz = at.z - p.position.z
  const d = Math.hypot(dx, dz, at.y - p.position.y - 1.67)
  const lateral = dx * Math.cos(p.yaw) - dz * Math.sin(p.yaw)
  return { d, pan: clamp((lateral / Math.max(d, 1)) * 1.28, -0.928, 0.928) }
}

/** Short effects share predecoded buffers. Long-running motors are independent
 * loops, with pitch, gain and pan following each drone as it crosses the room.
 */
export class Sound {
  private buffers = new Map<Clip, AudioBuffer>()
  private context?: BaseAudioContext
  private wantAudio = false
  private active = new Set<Voice>()
  private master?: GainNode
  private deck?: Voice
  private wind?: Voice
  private exposure = 0
  private motors: Voice[] = []
  private music?: Voice
  private lastStep = -1
  private lastFire = -1
  private lastBurst = 0
  private scoreLevel = 0
  private musicLevel = 0.45
  private pa = true
  private player: Player
  available = true
  constructor(player: Player) {
    this.player = player
  }
  async load(progress: () => void) {
    try {
      const decoder = new OfflineAudioContext(2, 1, 48000)
      await Promise.all(
        clips.map(async key => {
          const r = await fetch(file('audio/' + key + '.ogg'))
          if (!r.ok) throw Error('Missing audio ' + key)
          this.buffers.set(key, await decoder.decodeAudioData(await r.arrayBuffer()))
          progress()
        }),
      )
    } catch (error) {
      console.warn('Some sounds could not be decoded.', error)
      this.available = false
    }
  }
  static count = clips.length
  /** The offline capture runs this exact mix into a stereo buffer. */
  connect(c: BaseAudioContext) {
    if (this.context) throw Error('An output is already connected')
    this.context = c
    const limiter = c.createDynamicsCompressor()
    limiter.threshold.value = -7
    limiter.knee.value = 6
    limiter.ratio.value = 8
    limiter.attack.value = 0.0024
    limiter.release.value = 0.124
    this.master = c.createGain()
    this.master.connect(limiter).connect(c.destination)
  }
  // Only allocate a real output on an explicit gesture.
  unlock() {
    this.wantAudio = true
    try {
      if (!this.context) {
        const c = new AudioContext({ latencyHint: 'interactive' })
        this.connect(c)
        // A pending resume can complete after the mouse has been released,
        // even if suspend() already observed the suspended state.
        c.onstatechange = () => {
          if (!this.wantAudio && c.state === 'running') this.pause()
        }
      }
      const c = this.context
      if (c instanceof AudioContext)
        void c
          .resume()
          .then(() => {
            if (!this.wantAudio && c.state === 'running') this.pause()
          })
          .catch(() => (this.available = false))
    } catch {
      this.available = false
    }
  }
  settings(volume: number, music: number, pa: boolean, mute = false) {
    this.musicLevel = music
    this.pa = pa
    if (this.master && this.context)
      this.master.gain.setTargetAtTime(mute ? 0 : volume, this.context.currentTime, 0.009)
    this.musicGain(this.scoreLevel, 0.066)
  }
  pause() {
    this.wantAudio = false
    const c = this.context
    if (c instanceof AudioContext)
      void c
        .suspend()
        .then(() => {
          if (this.wantAudio && c.state === 'suspended') this.unlock()
        })
        .catch(() => {})
  }
  stop() {
    for (const v of this.active) v.source.stop()
    this.active.clear()
    this.motors.length = 0
    this.music = this.deck = this.wind = undefined
    this.exposure = 0
    this.scoreLevel = 0
  }
  private play(name: Clip, level: number, side = 0, factor = 1, delay = 0, repeat = false, offset = 0) {
    const c = this.context,
      b = this.buffers.get(name)
    if (!c || !b || !this.master) return
    const source = c.createBufferSource(),
      gain = c.createGain(),
      pan = c.createStereoPanner()
    source.buffer = b
    source.loop = repeat
    source.playbackRate.value = factor
    gain.gain.value = level
    pan.pan.value = side
    source.connect(pan).connect(gain).connect(this.master)
    const voice = { source, gain, pan }
    this.active.add(voice)
    source.onended = () => {
      this.active.delete(voice)
      gain.disconnect()
      pan.disconnect()
      source.disconnect()
    }
    source.start(c.currentTime + delay, offset)
    return voice
  }
  private volume(voice: Voice | undefined, value: number, fade = 0.071) {
    if (voice && this.context) voice.gain.gain.setTargetAtTime(value, this.context.currentTime, fade)
  }
  private musicGain(value: number, fade = 0.133) {
    this.scoreLevel = value
    this.volume(this.music, value * this.musicLevel, fade)
  }
  ui(click = false) {
    this.play(click ? 'accept' : 'nav', click ? 0.211 : 0.073)
  }
  intro() {
    this.stop()
    this.play('intro', 0.944)
  }
  range(count: number) {
    this.stop()
    this.deck = this.play('deck', 0, 0, 1, 0, true)
    this.volume(this.deck, 0.161, 0.21)
    this.wind = this.play('wind', 0, 0, 1, 0, true)
    for (let i = 0; i < count; i++) {
      const v = this.play('rotor', 0, 0, 1, 0, true, (i * 0.832) % 4.32)
      if (v) this.motors.push(v)
    }
  }
  stopDeck() {
    this.volume(this.deck, 0, 0.136)
    this.volume(this.wind, 0, 0.136)
    const end = (this.context?.currentTime ?? 0) + 0.72
    for (const loop of [this.deck, this.wind, this.music, ...this.motors]) loop?.source.stop(end)
  }
  track(drill: Drill) {
    const c = this.context
    if (!c) return
    // Crossfade over the doorway. Schedule automation only while crossing.
    const outside = ramp(room.halfDepth - 2.13, room.halfDepth + 2.18, this.player.position.z)
    if (!drill.done && outside !== this.exposure) {
      this.exposure = outside
      this.volume(this.wind, outside * 0.197, 0.146)
      this.volume(this.deck, 0.161 * (1 - 0.723 * outside), 0.146)
    }
    for (const [i, v] of this.motors.entries()) {
      const a = drill.targets[i]
      if (!a.visible) {
        this.volume(v, 0, 0.043)
        continue
      }
      const { d, pan } = position(this.player, a.position)
      const pitch = 0.782 + i * 0.05 + (a.status === 'dropping' ? 0.222 : 0) + Math.min(0.22, 1 / d)
      v.pan.pan.setTargetAtTime(pan, c.currentTime, 0.036)
      v.source.playbackRate.setTargetAtTime(pitch, c.currentTime, 0.06)
      this.volume(v, Math.min(0.121, 0.387 / (2 + d)) * (1 - 0.417 * this.exposure), 0.07)
    }
  }
  cue(event: RangeCue, wave: number, pos?: Vector3) {
    if (event === 'activate') {
      this.music = this.play('score', 0, 0, 1, 0, true)
      this.musicGain(0.29, 0.344)
    } else if (event === 'lift' && pos) {
      this.play('lift', 0.139, position(this.player, pos).pan, randomRate(0.134))
    } else if (event === 'wave') {
      this.musicGain(wave === 2 ? 0.484 : 0.387, 0.251)
      this.play('wave', 0.157)
    } else if (event === 'clear') {
      this.play('clear', 0.158, 0, 1, 0.131)
      if (this.pa) this.play(wave === 0 ? 'pa-second' : 'pa-last', 0.562, 0, 1, 0.346)
    } else if (event === 'finish') {
      this.musicGain(0, 0.29)
      this.volume(this.deck, 0.075, 0.646)
      this.play('finish', 0.321, 0, 1, 0.76)
      if (this.pa) this.play('pa-complete', 0.64, 0, 1, 1.161)
    }
  }
  move(event: PlayerEvent) {
    if (event === 'step' || event === 'stride' || event === 'land') {
      const land = event === 'land'
      if (land) this.play('land', 0.411)
      this.lastStep = (this.lastStep + 1 + Math.floor(Math.random() * 4)) % 5
      const gain = (land ? 0.216 : event === 'step' ? 0.154 : 0.274) * (1 - 0.486 * this.player.crouch)
      const side = this.player.lastStep % 2 ? 0.131 : -0.131
      const floor = this.player.position.z > room.halfDepth + 0.262 ? 'ice' : 'foot'
      this.play((floor + this.lastStep) as Clip, gain, side, randomRate(0.102))
      return
    }
    const gain = {
      up: 0.201,
      down: 0.163,
      swap: 0.258,
      empty: 0.326,
      seal: 0.388,
      ready: 0.267,
      inspect: 0.187,
      holster: 0.247,
      draw: 0.284,
      latch: 0.361,
      grab: 0.278,
      seat: 0.454,
      release: 0.399,
      check: 0.312,
    }
    const speed = this.player.pistol && (event === 'up' || event === 'down') ? 1.274 : 1
    this.play(event, gain[event], event === 'empty' ? -0.235 : 0.042, speed * randomRate(0.039))
  }
  brass(at: Vector3) {
    const { d, pan } = position(this.player, at)
    const gain = (at.z > room.halfDepth ? 0.096 : 0.186) / (1 + d * 0.37)
    this.play(Math.random() > 0.5 ? 'brass0' : 'brass1', gain, pan * 0.77, randomRate(0.077))
  }
  tumble(at: Vector3) {
    const { d, pan } = position(this.player, at)
    const level = clamp(2 / (d + 2), 0.081, 0.41)
    this.play('chip2', level * 0.7, pan, 0.537 * randomRate(0.26))
    this.play('seal', level * 0.31, pan, 0.759 * randomRate(0.184), 0.143)
  }
  shot(hit: Contact, chain: number) {
    this.lastFire = (this.lastFire + 1 + Math.floor(Math.random() * 3)) % 4
    if (this.player.pistol) {
      this.play(('shrike' + this.lastFire) as Clip, 0.939, 0.027, randomRate(0.021))
      if (this.player.ammo) this.play('close', 0.213, 0.127, randomRate(0.068), 0.065)
      else this.play('lock', 0.337, 0.113, randomRate(), 0.034)
    } else this.play(('pulse' + this.lastFire) as Clip, 0.861, 0.035, randomRate(0.032))
    const { d, pan } = position(this.player, hit.point)
    const volume = clamp(15 / (d + 8), 0.22, 1)
    if (hit.killed) {
      const fragments = ['burst', 'rupture0', 'rupture1'] as const
      this.lastBurst = (this.lastBurst + 1 + Math.floor(Math.random() * 2)) % fragments.length
      this.play(fragments[this.lastBurst], 0.56 * volume, pan, randomRate(0.111), 0.026)
      this.play('kill', 0.444, 0, randomRate(0.031), 0.038)
      if (hit.core) this.play('core', 0.271, 0, 1 + Math.min(5, chain - 1) * 0.059, 0.063)
    } else if (hit.drone) {
      this.play('hit', 0.541, 0, randomRate(), 0.035)
    } else if (d < 48) {
      this.play(
        ('chip' + Math.floor(Math.random() * 3)) as Clip,
        0.329 * volume,
        pan,
        randomRate(0.143),
        Math.min(0.105, d * 0.003),
      )
    }
  }
}
