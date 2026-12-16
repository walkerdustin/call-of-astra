import { CanvasTexture } from 'three'
import { rounds } from './shared.ts'

const ring = Math.PI * 2
const cyan = '#61dcfa',
  orange = '#fb6731',
  chalk = '#e1eff0'

/** One shared instrument feed for the operator and the control desks. */
export class Telemetry {
  private screen = document.createElement('canvas')
  private g = this.screen.getContext('2d', { alpha: false })!
  readonly texture = new CanvasTexture(this.screen)
  private last = ''
  constructor() {
    this.screen.width = 448
    this.screen.height = 320
    this.texture.anisotropy = 4
    this.refresh(0)
  }
  refresh(t: number, wave = 0, left = rounds[0]) {
    const tick = Math.floor(t * 15)
    const key = [wave, left, tick].join('-')
    if (key === this.last) return
    this.last = key
    const g = this.g
    const rect = (x: number, y: number, w: number, h: number, c: string) => {
      g.fillStyle = c
      g.fillRect(x, y, w, h)
    }
    const arc = (x: number, r: number, a: number, d: number, c: string, w: number) => {
      g.beginPath()
      g.arc(x, 153, r, a, a + d)
      g.strokeStyle = c
      g.lineWidth = w
      g.stroke()
    }
    rect(0, 0, 448, 320, '#071922')
    for (let i = 0; i < 19; i++) rect(i * 24, 55, 1, 187, '#103342')
    for (let i = 0; i < 8; i++) rect(0, 64 + i * 24, 448, 1, '#103342')
    rect(0, 0, 448, 50, '#123342')
    g.font = '600 35px Barlow'
    g.fillStyle = chalk
    g.fillText('VESPER', 18, 37)
    g.fillStyle = cyan
    g.fillText('0' + (wave + 1) + '   /   03', 307, 37)
    rect(112, 146, 224, 14, '#287187')
    for (const dir of [-1, 1]) {
      const x = 224 + dir * 122
      arc(x, 59, 0, ring, '#0e5c70', 7)
      arc(x, 48, 0, ring, '#0c202a', 30)
      for (let i = 0; i < 5; i++) {
        arc(x, 48, (ring * i) / 5 + dir * tick * 0.13, 0.87, cyan, 11)
      }
      arc(x, 14, 0, ring, cyan, 5)
    }
    arc(224, 51, 0, ring, '#05202e', 23)
    arc(224, 54, 0, ring, cyan, 5)
    arc(224, 45, 0, ring, chalk, 5)
    const pupil = left ? orange : cyan
    arc(224, 24, 0, ring, pupil, 8)
    arc(224, 9, 0, ring, pupil, 17)
    const size = 411 / rounds[wave]
    for (let i = 0; i < rounds[wave]; i++) {
      rect(20 + size * i, 251, size - 5, 21, i < left ? orange : '#255363')
    }
    rect(20, 290, 407, 4, '#286474')
    rect(20 + ((tick * 8) % 354), 290, 51, 4, cyan)
    this.texture.needsUpdate = true
  }
}
