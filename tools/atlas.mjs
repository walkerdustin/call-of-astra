// Vector graphics for physical markings, equipment, instrumentation and displays.
// Pre-rasterized together so none of these markings need a separate draw call.
import { createCanvas } from '@napi-rs/canvas'
import { mkdirSync, writeFileSync } from 'node:fs'
import { dice, TAU } from './lib.mjs'

const random = dice(907)
const ice = '#eff0dc',
  yellow = '#ffb523',
  orange = '#ff5a14',
  blue = '#6ddff8',
  ink = '#141c1f'
const items = []
const add = (id, w, h, paint) => items.push({ id, w, h, paint })
const rect = (x, y, w, h, c = ice) => {
  ctx.fillStyle = c
  ctx.fillRect(x, y, w, h)
}
const line = (x, y, x2, y2, c = ice, t = 2) => {
  ctx.strokeStyle = c
  ctx.lineWidth = t
  ctx.beginPath()
  ctx.moveTo(x, y)
  ctx.lineTo(x2, y2)
  ctx.stroke()
}
const polygon = (p, c = ice) => {
  ctx.fillStyle = c
  ctx.beginPath()
  p.forEach(([x, y]) => ctx.lineTo(x, y))
  ctx.closePath()
  ctx.fill()
}
const ring = (x, y, r, c = ice, s = 1, a = 0, b = TAU) => {
  ctx.strokeStyle = c
  ctx.lineWidth = s
  ctx.beginPath()
  ctx.arc(x, y, r, a, b)
  ctx.stroke()
}
function text(str, x, y, w, h, c = ice, font = 'Arial', bold = '900') {
  ctx.save()
  ctx.font = bold + ' 120px "' + font + '"'
  ctx.textBaseline = 'alphabetic'
  const m = ctx.measureText(str)
  ctx.translate(x, y)
  ctx.scale(
    w / (m.actualBoundingBoxLeft + m.actualBoundingBoxRight || m.width),
    h / (m.actualBoundingBoxAscent + m.actualBoundingBoxDescent),
  )
  ctx.fillStyle = c
  ctx.fillText(str, m.actualBoundingBoxLeft, m.actualBoundingBoxAscent)
  ctx.restore()
}
const micro = (str, x, y, w, h, c = ice) => text(str, x, y, w, h, c, 'Consolas', 'bold')
function stripes(x, y, w, h, c = ice, s = 36) {
  ctx.save()
  ctx.beginPath()
  ctx.rect(x, y, w, h)
  ctx.clip()
  for (let i = -h; i < w + h; i += s * 2)
    polygon(
      [
        [x + i, y],
        [x + i + s, y],
        [x + i + s - h * 0.72, y + h],
        [x + i - h * 0.72, y + h],
      ],
      c,
    )
  ctx.restore()
}
function sigil(x, y, w, c = ice) {
  ctx.save()
  ctx.translate(x, y)
  ctx.scale(w / 100, w / 100)
  polygon(
    [
      [0, 79],
      [46, 0],
      [59, 22],
      [26, 79],
    ],
    c,
  )
  polygon(
    [
      [37, 79],
      [62, 37],
      [74, 58],
      [67, 70],
      [61, 60],
      [50, 79],
    ],
    c,
  )
  polygon(
    [
      [55, 1],
      [72, 1],
      [100, 50],
      [91, 65],
    ],
    c,
  )
  ctx.restore()
}
function barcode(x, y, w, h, c = ink) {
  let i = 0
  while (i < w) {
    const l = ((0.5 + random() * 2.2) * w) / 100
    rect(x + i, y, Math.min(w - i, l), h, c)
    i += l + ((0.3 + random() * 1.7) * w) / 100
  }
}
function warning(x, y, w, c) {
  polygon(
    [
      [x, y + w * 0.88],
      [x + w * 0.5, y],
      [x + w, y + w * 0.88],
    ],
    c,
  )
  text('!', x + 0.45 * w, y + 0.28 * w, 0.1 * w, 0.43 * w, ink)
}
function grid(x, y, w, h, c, spacing = 22) {
  for (let i = 0; i <= w; i += spacing) line(x + i, y, x + i, y + h, c, 1)
  for (let i = 0; i <= h; i += spacing) line(x, y + i, x + w, y + i, c, 1)
}

add('sector', 860, 840, (w, h) => {
  text('07', 12, 16, w - 24, h - 112)
  micro('A E R I A L   //   D I V I S I O N', 16, h - 49, w - 32, 40)
})
add('symbol', 400, 332, () => sigil(4, 6, 392))
add('brand', 1024, 176, () => {
  sigil(0, 12, 190)
  text('A S T R A', 220, 14, 794, 105)
  micro('R E S E A R C H     +     D E V E L O P M E N T', 223, 143, 778, 23)
})
add('hazard', 1024, 92, (w, h) => stripes(0, 0, w, h, ice, 64))
add('start', 900, 160, () => {
  text('S T A R T', 100, 24, 700, 110)
  for (const x of [0, 835])
    polygon([
      [x, 90],
      [x + 33, 30],
      [x + 66, 90],
      [x + 50, 90],
      [x + 50, 134],
      [x + 16, 134],
      [x + 16, 90],
    ])
})
add('circle', 840, 840, () => {
  ring(420, 420, 408, ice, 12)
  ring(420, 420, 345, ice, 4)
  for (let i = 0; i < 8; i++) ring(420, 420, 362, ice, 12, (i * TAU) / 8 + 0.17, ((i + 1) * TAU) / 8 - 0.17)
  sigil(236, 245, 360)
  for (let i = 0; i < 48; i++) {
    ctx.save()
    ctx.translate(420, 420)
    ctx.rotate((i * TAU) / 48)
    rect(-3, 375, 6, i % 6 ? 12 : 26)
    ctx.restore()
  }
})
add('warning', 420, 310, () => {
  rect(0, 0, 420, 310, ink)
  rect(6, 6, 408, 298, ice)
  rect(11, 11, 398, 288, ink)
  rect(20, 20, 380, 78, yellow)
  warning(35, 28, 66, ink)
  text('CAUTION', 122, 35, 262, 44, ink)
  micro('AUTONOMOUS FLIGHT', 36, 120, 340, 26)
  micro('KEEP CLEAR OF BAY', 36, 163, 340, 26)
  stripes(20, 232, 380, 45, yellow, 22)
})
add('way', 952, 134, () => {
  rect(0, 0, 952, 134, ink)
  rect(2, 2, 132, 130, orange)
  text('07', 23, 20, 92, 92, ink)
  text('FLIGHT  DECK', 173, 30, 596, 70)
  polygon([
    [821, 63],
    [872, 18],
    [922, 63],
    [892, 63],
    [892, 110],
    [852, 110],
    [852, 63],
  ])
})
add('limit', 960, 112, () => {
  text('DANGER', 5, 4, 270, 73)
  micro('KEEP CLEAR', 5, 84, 270, 22)
  stripes(304, 8, 650, 94)
})
add('jet', 780, 176, () => {
  text('V E S P E R', 0, 8, 774, 108)
  micro('D R O N E    T E S T    P R O G R A M', 6, 137, 762, 30)
})
add('dock', 850, 124, () => {
  text('L A U N C H', 0, 10, 610, 100)
  for (let i = 0; i < 3; i++) {
    const x = 660 + i * 67
    polygon([
      [x, 106],
      [x + 36, 62],
      [x, 18],
      [x + 20, 18],
      [x + 56, 62],
      [x + 20, 106],
    ])
  }
})
for (const [id, s] of Object.entries({
  a: 'A',
  b: 'B',
  c: 'C',
  freight: 'GX-17',
  deck: 'DECK   07',
  exit: 'EXIT',
  ops: 'CONTROL',
  m1: '01',
  m2: '02',
  m3: '03',
  m4: '04',
  lift: 'LIFT   02',
  stow: 'STORAGE',
  run: 'KEEP CLEAR',
  range: 'RANGE',
  service: 'SERVICE',
  hold: 'STAND BY',
  logistics: 'LOGISTICS',
})) {
  add(id, s.length <= 2 ? 206 : 484, 148, (w, h) => text(s, 4, 4, w - 8, h - 8))
}
add('case', 520, 212, () => {
  rect(0, 0, 520, 212, '#d7d4be')
  text('A-314', 17, 12, 232, 70, ink)
  barcode(18, 96, 238, 76)
  micro('7F731.52.9.381', 18, 180, 224, 21, ink)
  rect(273, 12, 231, 184, ink)
  sigil(282, 34, 81)
  micro('FRAGILE', 378, 23, 106, 20, yellow)
  micro('THIS WAY', 378, 61, 106, 20)
  micro('UP  ↑ ↑', 378, 94, 105, 24)
  stripes(287, 140, 200, 40, ice, 16)
})
add('rack', 560, 204, () => {
  sigil(0, 6, 148)
  text('A-7', 170, 8, 222, 128)
  barcode(413, 8, 133, 126, ice)
  micro('P R O P E R T Y    O F    A S T R A', 6, 162, 537, 27)
})
add('poster', 424, 714, () => {
  rect(0, 0, 424, 714, '#becdd2')
  rect(14, 14, 396, 686, '#20313b')
  rect(28, 78, 368, 250, '#2c5663')
  sigil(96, 112, 228)
  text('A S T R A', 32, 27, 222, 33)
  text('STAY ALERT', 32, 352, 357, 52)
  text('SAFETY  FIRST', 32, 424, 350, 28, yellow)
  for (let i = 0; i < 9; i++) rect(32, 484 + i * 13, 150 + random() * 190, 4, '#819197')
  stripes(29, 636, 360, 45, yellow, 24)
})
add('terminal', 680, 376, () => {
  rect(0, 0, 680, 376, '#061319')
  rect(0, 0, 680, 36, '#173440')
  grid(10, 48, 414, 270, '#1c343c', 22)
  text('01    /    TELEMETRY', 13, 9, 204, 16)
  micro('SENSORS    ONLINE', 476, 9, 180, 15, blue)
  for (let j = 1; j <= 6; j++) ring(214, 182, j * 19, '#32717d', 1.8)
  for (let j = 0; j < 20; j++) {
    const a = (TAU * j) / 20
    line(
      214 + 101 * Math.cos(a),
      182 + 101 * Math.sin(a),
      214 + 116 * Math.cos(a),
      182 + 116 * Math.sin(a),
      blue,
      2,
    )
  }
  for (const [x, y] of [
    [121, 152],
    [283, 206],
    [202, 221],
  ]) {
    ring(x, y, 10, orange, 3)
    rect(x - 3, y - 3, 6, 6, orange)
  }
  for (let i = 0; i < 17; i++) {
    rect(444, 53 + 14 * i, 35 + random() * 142, 4, i === 5 ? orange : blue)
    rect(638, 53 + 14 * i, 14, 4, ice)
  }
  micro('VECTOR   /   305', 445, 306, 173, 16, blue)
  for (let i = 0; i < 100; i++) rect(14 + 6.6 * i, 358, 5, -4 - random() * 18, '#459fac')
})
add('diag', 660, 372, () => {
  rect(0, 0, 660, 372, '#0c1820')
  grid(4, 4, 652, 364, '#1d3342', 30)
  micro('SYS.  07  //  AUTONOMOUS', 24, 22, 280, 18, blue)
  text('VESPER', 24, 58, 234, 41, ice)
  for (const x of [162, 498]) {
    ring(x, 190, 75, blue, 4)
    ring(x, 190, 64, blue, 1)
    for (let i = 0; i < 6; i++) ring(x, 190, 58, blue, 12, (i * TAU) / 6, (i * TAU) / 6 + 0.7)
  }
  rect(237, 182, 186, 12, blue)
  ring(330, 190, 54, ice, 6)
  ring(330, 190, 41, blue, 9)
  ring(330, 190, 19, orange, 6)
  stripes(24, 309, 146, 28, orange, 12)
  barcode(474, 297, 156, 45, blue)
  micro('ID:01276-A', 456, 24, 166, 19)
})
add('scale', 128, 650, () => {
  for (let i = 0; i < 41; i++) rect(0, 6 + i * 15.8, i % 5 ? 32 : 68, 4)
  for (let i = 0; i <= 4; i++) micro('0' + i, 76, Math.max(4, 620 - i * 158), 46, 26)
})

add('model', 780, 198, () => {
  sigil(8, 19, 160)
  text('K E S T R E L', 201, 17, 556, 86)
  micro('A S T R A    /    M O D E L   0 1', 203, 135, 550, 33)
  rect(204, 185, 550, 4)
})
add('serial', 664, 234, () => {
  rect(0, 0, 664, 234, '#c7c7b9')
  rect(8, 9, 648, 217, ink)
  micro('AS-07    /    NO. 168775', 19, 21, 444, 42)
  barcode(22, 87, 438, 85, ice)
  micro('R&D  -  TEST  EQUIPMENT', 20, 191, 441, 20)
  for (let i = 0; i < 16; i++)
    for (let j = 0; j < 16; j++) if (random() < 0.5) rect(490 + j * 9.6, 41 + i * 9.6, 10, 10)
})
add('small', 422, 116, () => {
  text('V // 03', 4, 8, 213, 94)
  sigil(270, 3, 135)
})
add('unit', 238, 228, () => {
  text('03', 6, 6, 220, 164)
  stripes(6, 190, 221, 31, ice, 13)
})
add('stripe', 574, 103, () => {
  stripes(0, 0, 165, 102, ice, 24)
  micro('A-07', 188, 3, 169, 96)
  stripes(386, 0, 186, 102, ice, 24)
})
add('battery', 408, 184, () => {
  rect(0, 0, 408, 184, yellow)
  warning(12, 9, 134, ink)
  text('HIGH', 156, 18, 236, 64, ink)
  micro('VOLTAGE', 156, 102, 234, 39, ink)
  rect(158, 157, 232, 10, ink)
})
add('dial', 272, 272, () => {
  ring(136, 136, 125, ice, 4)
  for (let i = 0; i < 40; i++) {
    ctx.save()
    ctx.translate(136, 136)
    ctx.rotate((i * TAU) / 40)
    rect(-2, -119, 5, i % 5 ? 10 : 21)
    ctx.restore()
  }
  text('1', 49, 109, 29, 53)
  text('2', 191, 106, 36, 55)
  polygon(
    [
      [120, 74],
      [136, 41],
      [152, 74],
    ],
    orange,
  )
})
add('switch', 552, 90, () => {
  micro('A U T O', 9, 8, 160, 70)
  rect(212, 2, 9, 84, orange)
  for (let j = 0; j < 4; j++) rect(282 + j * 70, 16, 49, 54)
})
add('pulse', 240, 104, () => {
  for (let i = 0; i < 6; i++) rect(i * 41, 6, 29, 90)
})
add('charge', 169, 90, () => {
  text('C4', 2, 2, 165, 86)
})
add('device', 425, 89, () => {
  sigil(0, 0, 102)
  text('A S T R A', 128, 4, 288, 41)
  micro('B R E A C H   //   0 4', 128, 62, 288, 19, orange)
})
add('locked', 582, 86, () => {
  polygon(
    [
      [4, 44],
      [43, 5],
      [86, 44],
      [43, 83],
    ],
    orange,
  )
  rect(39, 19, 9, 32, ink)
  rect(39, 57, 9, 9, ink)
  text('RESTRICTED', 110, 11, 461, 65)
})
add('link', 345, 72, () => {
  micro('L I N K', 2, 4, 176, 64)
  for (let i = 0; i < 4; i++) rect(209 + i * 36, 44 - i * 14, 25, 24 + i * 14)
})
add('armed', 402, 72, () => {
  micro('A R M E D', 4, 3, 392, 66)
})

const N = 4096,
  M = 2048,
  pad = 10
const page = createCanvas(N, M),
  ctx = page.getContext('2d')
let x = pad,
  y = pad,
  h = 0
const atlas = {}
for (const it of items.sort((a, b) => b.h - a.h)) {
  if (x + it.w + pad > N) {
    x = pad
    y += h + pad * 2
    h = 0
  }
  if (y + it.h + pad > M) throw Error('Marking atlas full')
  stamp(it.id, x, y, it.w, it.h, it.paint)
  x += it.w + pad * 2
  h = Math.max(h, it.h)
}

// The first shelf has spare space under the two short warning plates.
// Keep the original UVs stable for assets that have already been baked.
function stamp(id, x, y, w, h, draw) {
  for (const [other, uv] of Object.entries(atlas)) {
    const [left, top, width, height] = [N * uv[0], M * (1 - uv[1] - uv[3]), N * uv[2], M * uv[3]]
    if (left < x + w + pad && left + width + pad > x && top < y + h + pad && top + height + pad > y)
      throw Error('Overlapping markings ' + other + ' and ' + id)
  }
  ctx.save()
  ctx.translate(x, y)
  ctx.beginPath()
  ctx.rect(0, 0, w, h)
  ctx.clip()
  draw(w, h)
  ctx.restore()
  atlas[id] = [x / N, 1 - (y + h) / M, w / N, h / M]
}
stamp('shrike', 2360, 420, 876, 176, () => {
  sigil(3, 10, 161)
  text('S H R I K E', 200, 6, 667, 106)
  rect(4, 143, 160, 23, orange)
  micro('A S T R A   /   P - 1 2    .    S E M I', 200, 139, 666, 31)
})
stamp('talon', 3258, 420, 356, 336, () => {
  // Swept wings and the hooked bill of the squadron insignia.
  for (const d of [-1, 1]) {
    ctx.save()
    ctx.translate(178, 0)
    ctx.scale(d, 1)
    polygon([
      [173, 6],
      [150, 92],
      [51, 178],
      [32, 122],
    ])
    polygon(
      [
        [136, 130],
        [114, 194],
        [45, 244],
        [53, 204],
      ],
      orange,
    )
    polygon([
      [95, 226],
      [36, 307],
      [24, 277],
    ])
    ctx.restore()
  }
  polygon([
    [129, 110],
    [187, 82],
    [227, 104],
    [206, 108],
    [212, 137],
    [189, 122],
    [202, 189],
    [178, 331],
    [155, 189],
    [162, 138],
  ])
  polygon(
    [
      [166, 106],
      [201, 103],
      [188, 114],
    ],
    ink,
  )
})
stamp('lot', 2360, 616, 876, 142, () => {
  barcode(3, 2, 368, 104, ice)
  micro('0 4 0 7  /  9 2 0 6', 4, 116, 367, 24)
  rect(404, 4, 7, 136, orange)
  text('P–12', 447, 4, 242, 81)
  for (let i = 0; i < 3; i++)
    polygon(
      [
        [739 + 48 * i, 5],
        [776 + 48 * i, 5],
        [751 + 48 * i, 85],
        [714 + 48 * i, 85],
      ],
      orange,
    )
  micro('M K   I I    //   0 7', 448, 109, 420, 29)
})
stamp('twelve', 3636, 420, 402, 171, () => {
  text('12', 6, 5, 202, 158)
  micro('R D', 238, 6, 153, 55)
  stripes(235, 87, 161, 76, orange, 21)
})
stamp('proof', 3636, 616, 402, 129, () => {
  micro('A S T R A', 6, 6, 387, 65)
  rect(6, 89, 387, 6, orange)
  micro('P R O O F   //   0 7', 8, 103, 384, 23)
})
console.log('Markings:', items.length, 'height:', y + h)
mkdirSync('.work', { recursive: true })
writeFileSync('.work/atlas.json', JSON.stringify(atlas))
writeFileSync('public/art/stencils.png', page.toBuffer('image/png'))
