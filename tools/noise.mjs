// Three tileable channels. Red drives large-scale variation, green is a rain streak
// mask and blue is a fine damage/scratch mask. Dimensions are powers of two.
import { createCanvas } from '@napi-rs/canvas'
import { writeFileSync } from 'node:fs'
import { dice } from './lib.mjs'

const random = dice(405)
const N = 1024
const cv = createCanvas(N, N),
  ctx = cv.getContext('2d')
const smooth = t => t * t * (3 - 2 * t)
function layer(w, h = w) {
  const values = Float32Array.from({ length: w * h }, random)
  return (u, v) => {
    const x = (u + 32) * w,
      y = (v + 32) * h,
      a = x | 0,
      b = y | 0
    const l = a & (w - 1),
      r = (a + 1) & (w - 1),
      t = (b & (h - 1)) * w,
      s = ((b + 1) & (h - 1)) * w
    const i = smooth(x - a),
      j = smooth(y - b)
    return (
      (values[l + t] * (1 - i) + values[r + t] * i) * (1 - j) +
      (values[l + s] * (1 - i) + values[r + s] * i) * j
    )
  }
}
function fbm(freq, octaves, ratio, fall) {
  const noise = Array.from({ length: octaves }, (_, i) => layer(freq << i, Math.max(1, (freq << i) >> ratio)))
  return (u, v) => {
    let a = 1,
      t = 0,
      c = 0
    for (const n of noise) {
      t += (n(u, v) - 0.5) * a
      c += a * a
      a *= fall
    }
    return 0.5 + (t / Math.sqrt(c)) * 0.819
  }
}
const n1 = fbm(4, 8, 0, 0.607),
  n2 = fbm(16, 6, 4, 0.744),
  n3 = fbm(32, 5, 0, 0.724)
ctx.fillStyle = 'black'
ctx.fillRect(0, 0, N, N)
for (let i = 0; i < 6800; i++) {
  const cx = random() * N,
    cy = random() * N
  const length = 3 + random() ** 6 * 112
  const a = random() ** 5 * 5.25 + Math.sin(cx * 0.05 + cy * 0.005) * 0.53
  const dx = Math.cos(a) * length,
    dy = Math.sin(a) * length
  ctx.lineWidth = 0.25 + random() ** 3 * 1.27
  ctx.strokeStyle = 'rgba(255,255,255,' + (0.35 + random() * 0.65) + ')'
  for (const x of [cx, cx > N - 130 ? cx - N : cx + N])
    for (const y of [cy, cy > N - 130 ? cy - N : cy + N]) {
      ctx.beginPath()
      ctx.moveTo(x, y)
      ctx.quadraticCurveTo(x + dx * 0.42, y + dy * 0.42 + random(), x + dx, y + dy)
      ctx.stroke()
    }
}
const bitmap = ctx.getImageData(0, 0, N, N),
  a = bitmap.data
for (let y = 0; y < N; y++)
  for (let x = 0; x < N; x++) {
    const i = (y * N + x) * 4,
      u = x / N,
      v = y / N
    const cloud = n1(u, v),
      fine = n3(u, v),
      scratch = a[i]
    a[i] = cloud * 255
    a[i + 1] = n2(u + fine * 0.0018, v) * 184 + fine * 71
    a[i + 2] = fine * 89 + random() * 84 + scratch * 0.78
  }
ctx.putImageData(bitmap, 0, 0)
writeFileSync('public/art/patina.png', cv.toBuffer('image/png'))
