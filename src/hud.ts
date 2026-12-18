import type { Contact, Drill } from './drill.ts'
import { targetCount } from './drill.ts'
import { touchDevice } from './input.ts'
import { clamp, ramp } from './math.ts'
import { clock, el, two } from './menu.ts'
import type { Player } from './player.ts'
import { bridge, gate, room, rounds, type Block } from './shared.ts'

const white = '#f7fbfa'
const orange = '#ff7731'
const smoke = '#091119dc'
const pale = '#cad4d5'
const tau = 2 * Math.PI
const half = Math.PI * 0.5
const line = '#d2e8ee5b'
const fills = { shadow: '#0000009e', soft: '#0b141ccd' }
const mapScale = 4.46
// On touch screens the thumbs own the bottom corners, so the score and the
// pistol's magazine move up under the wave and clock panels.
const layout = touchDevice ? { score: 398, sidearm: 100 } : { score: 853, sidearm: 786 }

type Label = { birth: number; body: string; score: number; core: boolean }
type Text = 'Teko' | 'Plex' | 'Barlow'

/** Screen-space drawing uses a 900-unit vertical canvas and keeps its center
 * exactly aligned with the optical axis, even at fractional render scales.
 */
export class HUD {
  private enabled = true
  private fps = el('fps')
  private sampleStart?: number
  private frames = 0
  private canvas: HTMLCanvasElement
  private g: CanvasRenderingContext2D
  private blocks: Block[]
  private labels: Label[] = []
  private width = 0
  private last = -10
  private core = false
  private kill = false
  private start = 0
  private armedAt = -1
  constructor(canvas: HTMLCanvasElement, blocks: Block[]) {
    this.canvas = canvas
    this.g = canvas.getContext('2d')!
    this.blocks = blocks.filter(b => (b.y ?? 0) < 1.9)
    this.resize()
  }
  resize() {
    const dpr = Math.min(devicePixelRatio, 2)
    const w = (this.canvas.width = Math.round(innerWidth * dpr))
    const h = (this.canvas.height = Math.round(innerHeight * dpr))
    this.width = (w * 900) / h
    this.g.setTransform(h / 900, 0, 0, h / 900, 0, 0)
  }
  reset(time: number) {
    this.labels.length = 0
    this.last = -10
    this.start = time
    this.armedAt = -1
  }
  toggle() {
    this.enabled = !this.enabled
    this.fps.hidden = !this.enabled
  }
  resetFps() {
    this.sampleStart = undefined
    this.frames = 0
    this.fps.textContent = ''
  }
  // Use real frame intervals, independent of the simulation's clamped time.
  countFrame(now: number) {
    if (this.sampleStart === undefined) {
      this.sampleStart = now
      return
    }
    this.frames++
    const elapsed = now - this.sampleStart
    if (elapsed < 500) return
    this.fps.textContent = Math.round((1000 * this.frames) / elapsed) + ' FPS'
    this.sampleStart = now
    this.frames = 0
  }
  shot(hit: Contact, time: number) {
    if (!hit.drone) return
    this.last = time
    this.core = hit.core
    this.kill = hit.killed
    if (!hit.killed) return
    this.labels.push({ birth: time, body: hit.core ? 'CORE HIT' : 'VESPER', score: hit.score, core: hit.core })
    if (this.labels.length > 3) this.labels.shift()
  }
  private text(
    label: string,
    x: number,
    y: number,
    size: number,
    color = white,
    font: Text = 'Barlow',
    align: CanvasTextAlign = 'left',
  ) {
    const g = this.g
    const weight = font === 'Teko' ? 700 : font === 'Plex' ? 500 : 600
    g.fillStyle = color
    g.textAlign = align
    g.font = weight + ' ' + size + 'px ' + font
    g.fillText(label, x, y)
  }
  private shape(points: number[], color: string, stroke?: string, width = 1) {
    const g = this.g
    g.beginPath()
    g.moveTo(points[0], points[1])
    for (let i = 2; i < points.length; i += 2) g.lineTo(points[i], points[i + 1])
    g.closePath()
    if (color) {
      g.fillStyle = color
      g.fill()
    }
    if (stroke) {
      g.lineWidth = width
      g.strokeStyle = stroke
      g.stroke()
    }
  }
  private rect(x: number, y: number, w: number, h: number, color: string) {
    this.g.fillStyle = color
    this.g.fillRect(x, y, w, h)
  }
  private ring(x: number, y: number, r: number, color: string, width = 1, a = 0, b = tau) {
    const g = this.g
    g.beginPath()
    g.arc(x, y, r, a, b)
    g.lineWidth = width
    g.strokeStyle = color
    g.stroke()
  }
  private radar(p: Player, drill: Drill, time: number) {
    const g = this.g,
      R = 78,
      k = mapScale
    g.save()
    g.translate(128, 123)
    g.beginPath()
    g.arc(0, 0, R, 0, tau)
    g.fillStyle = '#061016e5'
    g.fill()
    g.save()
    g.clip()
    // Local map. The through-hangar axis is north.
    g.rotate(p.yaw)
    g.save()
    g.scale(k, k)
    g.translate(-p.position.x, -p.position.z)
    const w = room.halfWidth,
      h = room.halfDepth
    this.rect(-w, -h, 2 * w, 2 * h, '#4e6269a8')
    g.lineWidth = 1.48 / k
    g.strokeStyle = '#d5eff6c4'
    g.strokeRect(-w, -h, 2 * w, 2 * h)
    const bw = bridge.halfWidth
    this.rect(-bw, h, bw * 2, bridge.end - h, '#4e6269a8')
    g.strokeRect(-bw, h, bw * 2, bridge.end - h)
    // Leave the actual walkable threshold open on the map.
    this.rect(-gate.halfWidth, h - 0.24, gate.halfWidth * 2, 0.48, '#35474f')
    for (let i = -5; i <= 5; i++) {
      const n = i * 5
      this.rect(n, -40, 0.125, 80, '#b7d0de22')
      this.rect(-40, n, 80, 0.125, '#b7d0de22')
    }
    for (const block of this.blocks) {
      const x = block.x - block.w / 2,
        z = block.z - block.d / 2
      this.rect(x, z, block.w, block.d, '#92a7ad')
    }
    this.ring(0, 0, 2.52, '#d7e7e69b', 0.145)
    g.restore()
    g.rotate(-p.yaw)
    this.ring(0, 0, 39, '#cad7dc2f')
    this.ring(0, 0, 65, '#cad7dc21')
    const cone = 0.814 - p.aim * 0.258
    g.beginPath()
    g.moveTo(0, 0)
    g.arc(0, 0, R, -half - cone, -half + cone)
    g.closePath()
    g.fillStyle = '#edfaff27'
    g.fill()
    g.lineWidth = 1
    g.strokeStyle = '#eefbff50'
    g.stroke()
    g.rotate(p.yaw)
    for (const a of drill.targets) {
      if (!a.visible) continue
      const x = (a.position.x - p.position.x) * k,
        y = (a.position.z - p.position.z) * k
      const scale = Math.min(1, (R - 7) / Math.hypot(x, y))
      g.save()
      g.translate(x * scale, y * scale)
      g.rotate(-p.yaw)
      this.ring(0, 0, 6.1 + Math.sin(time * 5.7), '#ff4a328c', 1.22)
      this.shape([-5, 0, 0, -5, 5, 0, 0, 5], '#ff5537', '#4b140b', 1.07)
      this.rect(-1.3, -1.3, 2.6, 2.6, '#ffeaca')
      g.restore()
    }
    g.restore()
    this.ring(0, 0, R + 1, '#0c161ccc', 6)
    this.ring(0, 0, R + 1, '#b8c5ca9a', 1)
    this.ring(0, 0, R + 3, orange, 2.65, -half - 0.412, -half + 0.412)
    for (let i = 0; i < 32; i++) {
      g.save()
      g.rotate((i * tau) / 32)
      this.rect(-0.64, R - 6, 1.28, i % 4 ? 2.54 : 5.52, i % 4 ? '#d9e8ef6f' : '#e0ebed')
      g.restore()
    }
    this.shape([-7.6, 8.6, 0, -10.51, 7.6, 8.6, 0, 5.18], white, '#0b141c', 1.74)
    g.restore()
  }
  private panel(drill: Drill, crouch: number) {
    const g = this.g
    g.save()
    g.translate(49, 214)
    this.shape([0, 0, 158, 0, 158, 27, 151, 34, 0, 34], smoke)
    this.rect(0, 0, 3, 34, orange)
    this.text('WAVE', 13, 23, 18)
    this.text(two(drill.wave + 1), 65, 25.5, 26, orange, 'Teko')
    this.text('/ ' + two(rounds.length), 91, 22, 14, pale, 'Plex')
    this.rect(0, 34, 158, 9, smoke)
    for (let i = 0; i < rounds[drill.wave]; i++) {
      const width = 158 / rounds[drill.wave]
      this.rect(width * i, 37, width - 2, 4, i < drill.remaining ? white : '#101d269e')
    }
    g.restore()
    g.save()
    g.translate(this.width - 45, 43)
    this.shape([-164, 0, 0, 0, 0, 43, -155, 43, -164, 34], fills.soft)
    this.rect(-3, 0, 3, 43, orange)
    this.ring(-137, 22.7, 9.3, pale, 1.95)
    this.rect(-140.8, 9, 7.5, 2.4, pale)
    this.rect(-138, 16, 2, 7, pale)
    this.text(clock(drill.stats.seconds, true), -15, 29.9, 24, white, 'Plex', 'right')
    g.restore()
    const stats = drill.stats
    g.save()
    g.translate(47, layout.score)
    this.shape([0, -66, 217, -66, 217, -10, 207, 0, 0, 0], smoke)
    this.rect(0, -66, 3, 66, orange)
    this.text('SCORE', 15, -41, 15, pale)
    this.text(stats.score.toLocaleString('en-US'), 15, -7, 42, white, 'Teko')
    this.rect(108, -53, 1, 39, line)
    this.text('DRONES', 123, -41, 15, pale)
    this.text(two(stats.kills), 123, -7, 42, white, 'Teko')
    this.text('/ ' + targetCount, 170, -14, 18, pale, 'Barlow')
    for (let j = 0; j < targetCount; j++)
      this.rect(j * 18.1, 3, 15.77, 3.535, stats.kills > j ? orange : '#0b161ad9')
    if (stats.chain > 1 && drill.chainLeft > 0) {
      this.shape([0, -100, 123, -100, 123, -70, 0, -70], fills.soft)
      this.text('×' + stats.chain + '  CHAIN', 12, -79, 19, orange)
      this.rect(0, -72, (123 * drill.chainLeft) / 2.725, 2, orange)
    }
    if (crouch > 0.05) {
      // A persistent stance cue is especially useful when X is toggled.
      const show = ramp(0.05, 0.81, crouch)
      g.translate(127, -100 + 3 * (1 - show))
      g.globalAlpha *= show
      this.rect(0, 0, 90, 30, fills.soft)
      for (const y of [8, 14])
        this.shape([8, y, 14, y + 3.4, 20, y, 20, y + 3.2, 14, y + 6.6, 8, y + 3.2], orange)
      this.text('CROUCHED', 26, 20, 15)
    }
    g.restore()
  }
  private sidearm(p: Player, done: boolean) {
    const g = this.g
    const low = p.ammo <= 3 && !done
    g.save()
    g.globalAlpha *= p.loadout.equipped
    g.translate(this.width - 45, layout.sidearm)
    this.shape([-187, 0, 0, 0, 0, 70, -177, 70, -187, 60], smoke)
    this.rect(-3, 0, 3, 70, orange)
    this.text('SHRIKE', -169, 30, 30, white, 'Teko')
    this.text(
      p.reload ? 'RELOADING' : low ? (touchDevice ? 'RELOAD' : 'R  RELOAD') : 'SEMI',
      -169,
      45,
      12,
      low || p.reload ? orange : pale,
      'Plex',
    )
    if (p.reload) this.rect(-170, 67, (167 * p.reload) / p.reloadTime, 3, orange)
    this.text(two(p.ammo), -17, 47, 54, low ? orange : white, 'Teko', 'right')
    for (let i = 0; i < p.loadout.capacity; i++) {
      const x = -169 + i * 12.52 + Math.floor(i / 3) * 2.4
      this.shape([x, 59, x + 3, 53, x + 13, 53, x + 10, 59], i >= p.ammo ? line : low ? orange : white)
    }
    g.restore()
  }
  private cross(p: Player, time: number) {
    const g = this.g
    g.save()
    g.translate(this.width / 2, 450)
    if (!p.reload && !p.inspect && p.sprint < 0.83 && p.aim < 0.974) {
      const opacity = (1 - ramp(0.14, 0.964, p.aim)) * (1 - p.sprint) * p.loadout.equipped
      const gap = 11 + p.spread * 15 + p.walking * 4
      g.save()
      g.globalAlpha *= opacity
      for (let i = 0; i < 4; i++) {
        this.rect(gap - 1.22, -1.85, 13.2, 3.7, '#0008')
        this.rect(gap, -0.978, 10.76, 1.956, white)
        g.rotate(half)
      }
      this.rect(-1.79, -1.79, 3.58, 3.58, '#0008')
      this.rect(-1.05, -1.05, 2.1, 2.1, white)
      g.restore()
    }
    const age = time - this.last
    if (age < 0.263) {
      const gap = 7.7 + ramp(0, 0.27, age) * 12
      const length = this.kill ? 14.36 : 9.695
      g.save()
      g.rotate(Math.PI * 0.25)
      g.globalAlpha *= 1 - ramp(0.128, 0.267, age)
      for (let i = 0; i < 4; i++) {
        this.shape(
          [gap, 0, gap + length, -2.67, gap + length, 2.67],
          this.kill ? (this.core ? '#ff3d18' : orange) : white,
          fills.shadow,
          0.83,
        )
        g.rotate(half)
      }
      g.restore()
    }
    this.labels = this.labels.filter(a => time - a.birth < 0.819)
    for (let i = 0; i < this.labels.length; i++) {
      const label = this.labels[this.labels.length - 1 - i]
      const age = time - label.birth
      const offset = -25 - 29 * i - ramp(0, 0.94, age) * 29
      g.save()
      g.globalAlpha *= 1 - ramp(0.43, 0.817, age)
      g.shadowColor = '#080c11'
      g.shadowBlur = 6
      g.shadowOffsetY = 1
      this.text('+' + label.score, 59, offset, 30, white, 'Teko')
      this.text(label.body, 123, offset - 3, 16, label.core ? '#ffc078' : white)
      g.restore()
    }
    if (!p.pistol && !p.loadout.switching && (p.reload || p.ammo <= p.loadout.capacity / 4)) {
      g.save()
      g.translate(0, 97)
      this.rect(-58, -20, 116, 32, fills.soft)
      this.text(
        p.reload ? 'RELOADING' : touchDevice ? 'RELOAD' : '[R] RELOAD',
        0,
        2,
        17,
        white,
        'Barlow',
        'center',
      )
      this.rect(-58, 12, 116 * (p.reload ? p.reload / p.reloadTime : 1), 3, orange)
      g.restore()
    }
    g.restore()
  }
  private message(drill: Drill, time: number, ctrl: boolean, pistol: boolean) {
    const g = this.g
    const between = drill.intermission > 0 || drill.done
    if (between || (drill.wave > 0 && drill.waveAge < 1.17)) {
      const progress = between ? 1.327 - drill.intermission : drill.waveAge
      const label = drill.done ? 'RANGE CLEAR' : between ? 'WAVE CLEAR' : 'WAVE ' + two(drill.wave + 1)
      g.save()
      g.globalAlpha *= drill.done ? 1 : ramp(0, 0.122, progress) * (1 - ramp(0.79, 1.17, progress))
      g.translate(this.width / 2, 139)
      const grad = g.createLinearGradient(-169, 0, 169, 0)
      grad.addColorStop(0, '#06111900')
      grad.addColorStop(0.368, smoke)
      grad.addColorStop(0.632, smoke)
      grad.addColorStop(1, '#06111900')
      g.fillStyle = grad
      g.fillRect(-169, -32, 338, 59)
      this.text(label, 0, 12, 40, white, 'Teko', 'center')
      this.rect(-62, 27, 124, 3, orange)
      g.restore()
    }
    // Touch controls label themselves with icons in place of key hints.
    if (touchDevice) return
    if (this.armedAt < 0 && drill.armed) this.armedAt = time
    const alpha = this.armedAt < 0 ? 1 : 1 - ramp(0, 0.38, time - this.armedAt)
    if (alpha <= 0) return
    g.save()
    g.globalAlpha *= alpha * (1 - ramp(7.5, 8, time - this.start))
    g.translate(this.width / 2, 831)
    const hints = [
      ['WASD', 'MOVE', 57, 128],
      [ctrl ? 'CTRL' : 'C/X', 'CROUCH', 47, 133],
      ['RMB', 'AIM', 47, 108],
      ['LMB', 'FIRE', 47, 110],
      [pistol ? '1' : '2', pistol ? 'RIFLE' : 'PISTOL', 25, 82],
    ] as const
    this.shape([-299, -22, 299, -22, 299, 14, 291, 22, -299, 22], fills.soft)
    let x = -281
    for (const [keys, action, w, advance] of hints) {
      g.strokeStyle = pale
      g.lineWidth = 1
      g.strokeRect(x, -12, w, 24)
      this.text(keys, x + w * 0.5, 5.6, 15, white, 'Plex', 'center')
      this.text(action, x + w + 10, 6, 18)
      x += advance
    }
    g.restore()
  }
  draw(p: Player, drill: Drill, time: number, ctrl = false) {
    if (this.canvas.hidden === this.enabled) this.canvas.hidden = !this.enabled
    if (!this.enabled) return
    const g = this.g
    g.clearRect(0, 0, this.width, 900)
    g.save()
    g.globalAlpha = clamp(ramp(0, 0.348, time - this.start), 0.027, 1)
    this.radar(p, drill, time)
    this.panel(drill, p.crouch)
    this.message(drill, time, ctrl, p.pistol)
    if (p.pistol) this.sidearm(p, drill.done)
    this.cross(p, time)
    g.restore()
  }
}
