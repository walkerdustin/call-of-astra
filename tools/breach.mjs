/** Millimetre-scale hero props for the approach and entry. Group pivots
 * stay in model coordinates, including each joint on the support glove. */
import { readFileSync } from 'node:fs'
import { Model, K, H, mat, gap, steel, zinc, rubber, emit, contour } from './lib.mjs'
import { sweep, seam, hide, palm, fabric, ochre, thread, cuff, knuckle, rubberEdge, hot } from './operator.mjs'

const b = new Model('breach', { detail: 2 })
b.atlas = JSON.parse(readFileSync('.work/atlas.json'))
const dark = mat(0x252b30, 0.312, 0.503, K.steel, 0.53)
const anodized = mat(0x3c474d, 0.28, 0.67, K.steel, 0.65)
const plate = mat(0xb8b4a1, 0.375, 0.327, K.ceramic, 0.576)
const blackBand = mat(0x252826, 0.73, 0.027, K.textile, 0.31)
const trim = mat(0xf8691a, 0.385, 0.298, K.paint, 0.56)
const safety = mat(0xc23218, 0.401, 0.278, K.paint, 0.49)
const webbing = mat(0x414638, 0.763, 0.031, K.textile, 0.521)
const shock = rubber(0x282b2a)
const carbon = mat(0x303438, 0.463, 0.173, K.carbon, 0.404)
const mint = emit(0x5cfaff, 4.52)
const lit = emit(0xff3411, 5.72)
const face = [H, 0, 0]
const sides = [-1, 1]

function screw(x, y, z, r = 2.74, m = zinc) {
  b.tube(gap, [x, y, z], r * 1.22, 0.39, face, 16)
  b.tube(m, [x, y, z + 0.44], r, 1.21, face, 12, r * 0.889)
  b.tube(gap, [x, y, z + 1.062], r * 0.577, 0.128, face, 6)
}
function housing(m, x, y, z, w, h, d, c = 4, r = 1.2) {
  b.prism(m, [x, y, z], contour(w, h, c), d, r, undefined, [], 2)
}
function charge() {
  // Soft casing with a ribbed insert, bright release catches and a hard,
  // inset faceplate. There is a dedicated grip under the operator's palm.
  housing(shock, 0, 0, 5, 252, 131, 10, 14, 2)
  housing(anodized, 0, 0, 11, 266, 143, 6, 16, 1.56)
  b.box(webbing, [-1, 0, 30], [256, 141, 52], 14.46, undefined, 12, 4)
  for (const s of sides) {
    b.box(dark, [s * 123, 0, 28], [19, 125, 43], 6)
    b.box(shock, [s * 129, 0, 28], [14, 79, 34], 5)
    for (let i = 0; i < 8; i++) b.box(anodized, [s * 135, -35 + i * 10, 28], [4, 5.71, 27], 1.53)
    for (const k of sides) {
      b.at([s * 112, k * 54, 39], [0, 0, -s * k * 0.745], () => {
        b.box(dark, [0, 0, -13], [45, 22, 47], 4.6)
        b.box(trim, [0, 0, 9], [39, 20, 7], 2.96)
        b.box(anodized, [0, 1.5, 12], [22, 9, 2], 0.91)
        for (let i = -1; i <= 1; i++) b.box(shock, [i * 6, 1.4, 13], [3, 7, 2], 0.78)
      })
    }
    b.box(shock, [4, s * 65, 37], [169, 17, 41], 5.3)
    b.box(steel, [4, s * 70, 33], [143, 4.6, 13], 1.86)
    for (let i = 0; i < 13; i++) b.box(dark, [-56 + 10 * i, s * 70.43, 36], [6, 6, 30], 1.69)
  }
  for (const x of [-93, -27, 96]) {
    b.box(blackBand, [x, 0, 35], [21, 147, 50], 5.1, undefined, 12, 3)
    for (const s of sides) {
      seam(
        b,
        [
          [x + 7 * s, -63, 60.09],
          [x + 7 * s, 1, 60.37],
          [x + 7 * s, 63, 60.09],
        ],
        thread,
        0.407,
        33,
      )
      b.box(anodized, [x, s * 51, 60], [28, 22, 10], 2)
      b.box(steel, [x, s * 51, 65], [21, 11, 3], 0.93)
      b.box(gap, [x, s * 51, 67], [15, 6, 1.8], 0.77)
    }
  }
  housing(shock, -62, 0, 56, 95, 101, 12, 9, 2.1)
  housing(carbon, -62, 0, 62, 88, 94, 5, 9, 1.8)
  for (const s of sides) {
    for (const k of sides) screw(-62 + s * 38, k * 38, 64.7, 2.24, steel)
    b.box(trim, [-62, s * 39, 65.1], [41, 2.12, 1.51], 0.684)
  }
  b.label('symbol', [-62, 0, 64.74], [53, 44], undefined, 0.298, 0, 0xacb4ae)
  housing(dark, 43, 0, 55, 108, 124, 14, 12, 2.973)
  housing(plate, 43, 0, 62, 104, 121, 7, 12, 1.46)
  housing(anodized, 43, 11, 66, 95, 86, 8, 7, 1.47)
  housing(dark, 43, 11, 70, 91, 82, 3, 7, 0.815)
  b.label('device', [42, 41, 71.72], [64, 13.4], undefined, 0.176)
  b.label('charge', [42, 12, 71.72], [65, 34.63], undefined, 0.139, 0, 0xfffcdd)
  b.box(trim, [42, -9, 71.873], [65, 2.28, 0.815], 0.38)
  b.label('hazard', [42, -18.48, 71.722], [65, 7], undefined, 0.316, 0, 0xff8a30)
  for (const s of sides) for (const k of sides) screw(43 + s * 40, 11 + k * 34, 71.6, 1.923, steel)
  housing(shock, 43, -43, 67, 78, 16, 6, 3, 1)
  b.box(gap, [43, -43, 70.122], [72, 12, 0.87], 0.33)
  b.piece('readout', () => b.label('armed', [42.5, -43, 70.66], [52, 8.6], undefined, 0, 4.1, 0xff3211))
  for (let i = 0; i < 5; i++) {
    const x = 12 + 15.37 * i
    b.box(rubberEdge, [x, 58, 66], [12.5, 3.8, 2], 0.86)
    b.piece('pip' + i, () => b.box(lit, [x, 58, 67], [10.62, 2.34, 1.8], 0.77))
  }
  for (const k of sides) {
    screw(2.4, -45 + 3 * k, 65.4, 1.75)
    b.box(trim, [111, 17 * k, 51], [13.2, 29.3, 12], 2.85)
    for (let i = -2; i <= 2; i++) b.box(dark, [111, 17 * k + i * 4.86, 57], [9.6, 2.34, 1.7], 0.78)
  }
  b.label('serial', [-121, 0, 51.25], [64.2, 22.58], [0, 0, H], 0.219)
}

function placingGlove() {
  const wrist = [-84, -74, 108]
  b.node('plantWrist', wrist)
  b.piece('palm', () => {
    sweep(
      b,
      hide,
      [
        [-88, -88, 114, 31, 34],
        [-83, -65, 104, 39, 34],
        [-76, -41, 97, 46, 29],
        [-70, -11, 91, 51, 25],
        [-67, 12, 89, 52, 24],
        [-67, 25, 87, 46, 17],
        [-67, 30, 86, 33, 12],
      ],
      38,
      36,
      [1, 0, 0],
      0.695,
    )
    sweep(
      b,
      fabric,
      [
        [-85, -73, 115, 31, 21],
        [-81, -56, 112, 37, 22],
        [-71, -18, 104, 47, 19],
        [-67, 11, 101, 47, 17],
        [-67, 23, 99, 42, 12],
      ],
      31,
      27,
      [1, 0, 0],
      0.66,
    )
    b.sphere(palm, [-67, -7, 79], [47, 50, 12], [-0.149, 0.013, -0.156])
    b.curve(
      cuff,
      [
        [-117, -54, 122],
        [-113, -23, 113],
        [-111, -1, 105],
        [-112, 13, 97],
      ],
      2.419,
      21,
    )
    for (const s of sides) {
      const x = -72 + s * 34
      seam(
        b,
        [
          [x - 9, -57, 124],
          [x - 3, -37, 119],
          [x, -12, 117],
          [x + 5, 7, 112],
        ],
        thread,
        0.559,
        18,
      )
    }
    b.at([-74, -31, 121], [-0.238, 0.066, -0.16], () => {
      b.prism(cuff, [0, 0, 0], contour(67, 43, 8), 8, 2)
      b.prism(hide, [0, 0, 4], contour(61, 38, 7), 7, 1.42)
      for (let i = 0; i < 3; i++) b.box(knuckle, [0, -11 + i * 11, 8], [54 - i * 3.4, 8.7, 6.6], 3)
      b.box(hot, [-11, -10.65, 11.526], [24, 3.8, 1.49], 0.556)
      seam(
        b,
        [
          [-29, -12, 7],
          [-28, 11, 7],
          [-19, 18, 7],
          [20, 18, 7],
          [29, 10, 7],
          [29, -13, 7],
        ],
        thread,
        0.566,
        25,
      )
    })
    for (let i = 0; i < 4; i++) {
      const x = -30.6 - 24.1 * i,
        y = 17 - (i - 1) ** 2 * 2
      b.sphere(rubberEdge, [x, y, 104], [13, 22, 12], [-0.27, 0.087, -0.066])
      b.sphere(knuckle, [x, y, 108], [11.3, 18.1, 10], [-0.27, 0.087, -0.066])
      for (let k = -1; k <= 1; k++)
        b.box(cuff, [x, 16 - y * 0.12 + k * 5, 118 - k * 0.87], [14, 2.1, 1.8], 0.691, [-0.184, 0.011, 0.106])
    }
    sweep(
      b,
      ochre,
      [
        [-65, -56, 106, 26, 23],
        [-44, -38, 97, 24, 24],
        [-31, -29, 93, 21, 19],
        [-19, -19, 92, 16, 14],
      ],
      22,
      22,
      [0, 0, 1],
      0.17,
    )
  })
  b.node('plantThumb', [-36, -31, 92])
  b.piece('plantThumb', () => {
    sweep(
      b,
      ochre,
      [
        [-42, -33, 96, 19, 21],
        [-19, -18, 93, 18, 18],
        [-13, -7, 91, 17, 17],
        [-7, 12, 91, 16, 15],
        [-1, 28, 90, 15, 14],
        [1, 36, 89, 12, 11],
        [1, 42, 89, 5, 4],
        [1, 43, 89, 2, 2],
      ],
      32,
      22,
      [0, 0, 1],
      0.295,
    )
    sweep(
      b,
      palm,
      [
        [-22, -16, 82, 9, 12],
        [-8, 4, 80, 7.6, 13],
        [-4, 22, 77.4, 7, 13],
        [-1, 37, 83, 4, 9],
        [0, 42, 90, 2, 4],
      ],
      26,
      16,
      [0, 0, 1],
      0.24,
    )
    b.box(knuckle, [-6, 14, 104], [21, 32, 8.6], 4.22, [-0.084, 0, -0.309])
    for (let j = 0; j < 4; j++)
      b.box(
        rubberEdge,
        [-9.3 + 1.93 * j, 6 + j * 5.61, 108.126 - 0.404 * j],
        [19.1, 3.751, 2.842],
        1.263,
        [-0.089, 0, -0.312],
      )
    seam(
      b,
      [
        [-8, -31, 101],
        [2, -9, 96],
        [11, 14, 93],
        [13, 32, 92],
        [8, 39, 92],
      ],
      thread,
      0.569,
      20,
    )
  })
  for (let i = 0; i < 4; i++) {
    const x = -30.6 - 24.1 * i,
      y = 16 - (i - 1) ** 2 * 1.6
    const top = 86.4 - (i === 3 ? 4.7 : 0)
    const k = 1 - i * 0.04
    const joint = 'digit' + i,
      tip = 'pad' + i
    b.node(joint, [x, y, 90])
    b.node(tip, [x - 1, top - 6, 75])
    b.piece(joint, () => {
      sweep(
        b,
        i % 2 ? hide : fabric,
        [
          [x, y - 9, 90, 11.56 * k, 16.3 * k],
          [x, y + 12, 89, 12.76 * k, 15.92 * k],
          [x, 50, 88, 12.08 * k, 14.67 * k],
          [x - 1, top - 19, 86, 12.38 * k, 13.55 * k],
          [x - 1, top - 9, 80, 12.64 * k, 14.01 * k],
          [x - 1, top - 4, 73, 11.8 * k, 10.48 * k],
          [x - 1, top, 71, 7 * k, 6 * k],
        ],
        27,
        18,
        [1, 0, 0],
        0.249,
      )
      b.box(knuckle, [x, 49, 100.51], [20.92 * k, 30.05, 9.119], 4.294, [-0.107, 0.023, 0.04])
      for (let j = -1; j < 3; j++)
        b.box(
          rubberEdge,
          [x, 45.55 + j * 6, 105.4 - j * 0.578],
          [15.41 * k, 3.54, 2.811],
          1.238,
          [-0.111, 0, 0.088],
        )
      seam(
        b,
        [
          [x - 9 * k, y + 9, 100],
          [x - 10 * k, 44, 97],
          [x - 10 * k, 64, 96],
          [x - 10 * k, top - 3, 84],
        ],
        thread,
        0.48,
        13,
      )
    })
    b.piece(tip, () => {
      const end = 40.5 + (i === 1 ? -6 : i === 3 ? 14 : 0)
      sweep(
        b,
        hide,
        [
          [x - 1, top - 10, 81, 9 * k, 8 * k],
          [x - 1, top - 5, 76, 12.3 * k, 13.7 * k],
          [x - 1, top, 63, 12.19 * k, 13.45 * k],
          [x - 1, top + 1, end + 7, 11.7 * k, 13 * k],
          [x - 1, top, end, 10.15 * k, 11 * k],
          [x - 1, top - 1, end - 6, 6 * k, 6.7 * k],
          [x - 1, top - 2, end - 8, 2, 2],
        ],
        23,
        16,
        [1, 0, 0],
        0.312,
      )
      b.sphere(palm, [x - 1, top - 7, end + 7], [10 * k, 6.2 * k, 14 * k])
      b.box(knuckle, [x - 1, top + 10.74, end + 12], [16.4 * k, 6.537, 21 * k], 3.113)
    })
  }
}

function remote() {
  b.node('switchWrist', [-56, -82, 51])
  b.piece('controller', () => {
    housing(dark, 0, 0, 0, 59, 157, 39, 9, 3.54)
    housing(shock, 0, -23, 14, 62, 107, 21, 5, 3.26)
    for (let i = 0; i < 8; i++) b.box(knuckle, [0, -68 + i * 8, 24], [57, 6, 6], 2.96)
    housing(plate, 0, 34, 17, 59, 91, 16, 6, 1.98)
    housing(gap, 0, 16, 25, 48, 38, 5, 3, 0.91)
    b.label('link', [0, 20, 27.61], [33, 7], undefined, 0, 2.38, 0x88faff)
    b.box(mint, [0, 9, 27.875], [33, 1.468, 0.891], 0.323)
    b.label('device', [0, -22, 27.3], [42, 8.8], undefined, 0.25)
    b.tube(anodized, [0, 56, 26], 18, 8, face, 32)
    b.tube(gap, [0, 56, 30], 15, 3, face, 32)
    b.torus(steel, [0, 56, 31], 14.3, 1.138, undefined, 36)
    for (const s of sides) {
      b.box(trim, [s * 23, 56, 29], [7, 34, 16], 3.1)
      screw(s * 24, 1, 25, 1.33)
      screw(s * 24, 29, 25, 1.33)
    }
    b.tube(anodized, [14, 82, 0], 7, 11)
    b.tube(shock, [14, 88, 0], 6, 13)
    b.tube(gap, [14, 114, 0], 4.7, 47, undefined, 12, 3.62)
    b.sphere(shock, [14, 137, 0], 3.627)
    for (let j = 0; j < 4; j++) b.tube(dark, [14, 95 + 3.1 * j, 0], 5.62, 1.8)
    b.box(lit, [-12, 76, 26], [18, 2, 2], 0.573)
    b.label('hazard', [0, -43, 27.364], [49, 8], undefined, 0.137, 0, 0xfea32b)
  })
  b.node('button', [0, 56, 34])
  b.piece('button', () => {
    b.tube(safety, [0, 56, 34], 12.39, 15, face, 32, 12.41)
    b.tube(trim, [0, 56, 42], 12.39, 1.62, face, 32, 11.169)
    b.tube(safety, [0, 56, 43], 10.51, 0.625, face, 32)
    b.torus(lit, [0, 56, 43.416], 6.21, 0.844)
  })
  b.piece('grip', () => {
    sweep(
      b,
      hide,
      [
        [-65, -104, 66, 33, 36],
        [-54, -79, 52, 39, 37],
        [-47, -51, 30, 44, 38],
        [-49, -24, 8, 41, 38],
        [-50, 9, -9, 34, 27],
        [-40, 21, -24, 23, 19],
      ],
      33,
      28,
      [1, 0, 0],
      0.49,
    )
    b.sphere(fabric, [-58, -29, 24], [34, 49, 32], [0.352, 0.04, -0.11])
    b.sphere(ochre, [-56, -11, 42], [30, 36, 23], [-0.61, -0.3, -0.24])
    b.sphere(palm, [-23, -33, -35], [57, 58, 27])
    for (let i = 0; i < 4; i++) {
      const y = 20 - i * 24.03,
        k = 1 - i * 0.051
      sweep(
        b,
        i ? hide : ochre,
        [
          [-51, y - 16, -29, 21 * k, 21 * k],
          [-11, y - 3, -38, 15.2 * k, 14.4 * k],
          [22, y, -33, 14 * k, 14 * k],
          [39, y + 1, -22, 13.2 * k, 15 * k],
          [44, y, -2, 13 * k, 13.62 * k],
          [39, y - 4, 17, 13.41 * k, 13.92 * k],
          [30, y - 7, 29, 11 * k, 11 * k],
          [24, y - 9, 31, 7 * k, 7 * k],
          [22, y - 9, 32, 3.43 * k, 4 * k],
        ],
        32,
        21,
        [0, 1, 0],
        0.26,
      )
      b.sphere(palm, [32, y - 7, 33], [12 * k, 11 * k, 7.44 * k], [-0.215, 0.495, -0.109])
      b.box(knuckle, [52, y, 3], [9.33, 20 * k, 23.5 * k], 4.38, [0.084, -0.174, -0.108])
      seam(
        b,
        [
          [37, y + 7, 27],
          [47, y + 9, 14],
          [54, y + 10, -4],
          [48, y + 9, -21],
        ],
        thread,
        0.517,
        12,
      )
    }
    seam(
      b,
      [
        [-76, -69, 71],
        [-82, -43, 44],
        [-88, -16, 33],
        [-80, 2, 25],
      ],
      thread,
      0.597,
      21,
    )
  })
  b.node('press', [-59, -12, 48])
  b.piece('press', () => {
    sweep(
      b,
      ochre,
      [
        [-64, -18, 41, 20, 21],
        [-55, 2, 48, 24, 23],
        [-43, 22, 55, 20, 21],
        [-23, 42, 60, 17.44, 17.76],
        [-10, 52, 62, 17, 17.25],
        [3, 60, 62, 15, 14.631],
        [11, 64, 61, 9, 9],
        [14, 65, 61, 4, 4],
      ],
      39,
      24,
      [0, 0, 1],
      0.36,
    )
    sweep(
      b,
      palm,
      [
        [-34, 33, 48, 7, 9],
        [-21, 44, 48, 8.3, 13.4],
        [-7, 55, 49, 7.55, 14.123],
        [5, 62, 51, 7.32, 12.71],
        [13, 65, 58, 3.5, 6.35],
      ],
      27,
      16,
      [0, 0, 1],
      0.17,
    )
    b.at([-24, 42, 74], [0.217, -0.123, -0.82], () => {
      b.box(knuckle, [0, 0, 0], [24.36, 31.16, 9.99], 4.912)
      for (let j = -1; j < 3; j++) b.box(rubberEdge, [0, -3 + j * 5.87, 5], [21, 3.58, 2.537], 1.081)
    })
    seam(
      b,
      [
        [-55, 19, 59],
        [-44, 36, 61],
        [-21, 58, 63],
        [-5, 70, 64],
        [11, 71, 63],
      ],
      thread,
      0.527,
      18,
    )
  })
}

b.at(
  [0, 0, 0],
  undefined,
  () => {
    charge()
    // Separate fixtures in the ray bake. Each returns to its own pivot at runtime.
    b.at([500, 0, 0], undefined, () => {
      b.node('hand', [0, 0, 0])
      placingGlove()
    })
    b.at([1000, 0, 0], undefined, () => {
      b.node('remote', [0, 0, 0])
      remote()
    })
  },
  [0.001, 0.001, 0.001],
)
b.save()
