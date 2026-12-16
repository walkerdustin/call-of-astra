import { readFileSync } from 'node:fs'
import {
  T,
  K,
  Model,
  H,
  TAU,
  PI,
  mat,
  paint,
  cast,
  rubber,
  shade,
  steel,
  zinc,
  orange,
  yellow,
  gap,
  black,
  white,
  dice,
} from './lib.mjs'
import {
  red,
  ivory,
  blue,
  iron,
  graphite,
  amb,
  frost,
  pipe,
  bumper,
  rail,
  fluorescent,
  container,
  hauler,
  barricade,
  canister,
  cone,
  hose,
  vent,
  terminal,
  ladder,
  gate,
  corrugated,
  winch,
} from './props.mjs'

const b = new Model('hangar', { step: 0.324 })
b.atlas = JSON.parse(readFileSync('.work/atlas.json'))
const rand = dice(10737)
const deck = mat(0x838682, 0.46, 0.075, K.ground, 0.61)
const floor = [-H, 0, 0]
const ash = cast(0xb7b5ab)
const gunmetal = cast(0x586873)
const safety = cast(0xe5591c)
const panel = paint(0x9ca9a8)
const support = paint(0x414d56)
const trim = paint(0x9e3b18)
const drain = mat(0x42494d, 0.4, 0.65, K.drain, 0.4)
const stripe = (hex, wear = 0.64) => mat(hex, 0.62, 0.06, K.paint, wear)
const charcoal = stripe(0x243136, 0.78)
const offwhite = stripe(0xe7e2ce, 0.81)
const gold = stripe(0xf5a122, 0.74)
const dark = paint(0x1e292e)

function ground() {
  b.piece('floor', () => {
    for (let i = 0; i < 5; i++)
      for (let j = 0; j < 7; j++) {
        const m = shade(deck, 0.91 + rand() * 0.122)
        const x = -8 + i * 4,
          z = -12 + j * 4
        b.plane(m, [x, 0, z], [3.986, 3.988], floor, 0.123)
      }
  })
  b.plane(gap, [0, -0.013, 0], [20.1, 28.1], floor, 1.3)
  function line(m, x, z, w, d, y = 0.003) {
    b.plane(m, [x, y, z], [w, d], floor, 0.161)
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const z = 4 * i - 12
      line(black, s * 6.92, z, 0.438, 3.991)
      line(drain, s * 6.92, z, 0.349, 3.947, 0.009)
      for (const f of [-1, 1]) {
        line(steel, s * 6.92 + f * 0.195, z, 0.027, 3.983, 0.008)
        line(steel, s * 6.92, z + f * 1.98, 0.412, 0.034, 0.013)
      }
      line(steel, s * 6.92, z, 0.42, 0.043, 0.012)
    }
    line(gold, 6.531 * s, 0.01, 0.101, 27.94)
    line(offwhite, 3.083 * s, 0.91, 0.06, 18.181)
    for (let i = -6; i <= 5; i++) {
      const z = i * 2 + 0.276
      line(gold, s * 6.282, z, 0.379, 0.102)
      if (i > -5 && i <= 4) line(offwhite, 3.269 * s, z - 0.23, 0.347, 0.053)
    }
    for (const z of [-8, 7.92]) {
      line(charcoal, s * 4.716, z, 1.854, 0.396)
      b.label('hazard', [s * 4.716, 0.006, z], [1.84, 0.337], floor, 0.73, 0, 0xf6a428)
    }
    for (let i = 0; i < 3; i++) {
      b.label('m' + (i + 1), [3.632 * s, 0.006, 6.515 - i * 5.842], [0.632, 0.413], floor, 0.82)
    }
    for (let i = -4; i <= 3; i++) {
      const x = s * 2.83
      line(charcoal, x, i * 2, 0.03, 0.87)
    }
  }
  line(gold, 0, 8.52, 6.193, 0.148)
  line(gold, 0, -8.44, 6.162, 0.109)
  b.label('start', [0, 0.004, 8.935], [1.873, 0.292], floor, 0.73, 0, 0xf8c255)
  b.label('circle', [0, 0.004, -0.657], [5.23, 5.23], floor, 0.86, 0, 0xdedbc8, 0.134)
  b.label('limit', [0, 0.004, -9.41], [4.02, 0.37], floor, 0.66, 0, 0xe89913)
  for (const z of [3.7, 4.12, 4.54, -5.27, -5.69]) {
    for (const s of [-1, 1])
      b.plane(offwhite, [s * 0.25, 0.005, z], [0.56, 0.124], [-H, s * -0.434, 0, 'YXZ'], 0.16)
  }
  for (let i = 0; i < 14; i++) {
    const x = (rand() > 0.5 ? 1 : -1) * (3.76 + rand() * 5.84),
      z = rand() * 25 - 12.5
    b.plane(
      charcoal,
      [x, 0.005, z],
      [rand() * 0.034 + 0.025, rand() * 1.91 + 0.153],
      [-H, rand() * TAU, 0, 'YXZ'],
      0.35,
    )
  }
  for (let i = 0; i < 265; i++) {
    const x = (rand() > 0.5 ? 1 : -1) * (2.38 + rand() * 7.32),
      z = rand() * 26 - 13
    const l = rand() ** 3 * 0.114 + 0.017
    const m = i % 7 === 0 ? yellow : i % 6 === 0 ? ivory : i % 2 ? iron : rubber(0x4c4941)
    if (i % 18 === 0) b.box(m, [x, 0.012, z], [0.114, 0.012, 0.188], 0, [0, rand() * TAU, 0.051])
    else b.box(m, [x, 0.007, z], [l * 0.29, l * 0.114, l], 0, [0, rand() * TAU, 0.03])
  }
}

function tower() {
  // Bold, sun-facing landmark between the panorama and the service galleries.
  b.at([2.35, 0, -12.441], undefined, () => {
    b.slab(gunmetal, [0, 5, -0.83], [6, 10, 1.56], 0.061, undefined, 0.47)
    b.solid([0, 5, -0.78], 6.1, 10, 1.8)
    for (const s of [-1, 1]) {
      b.slab(iron, [s * 2.902, 4.85, 0.021], [0.205, 9.7, 0.28], 0.022)
      b.box(steel, [s * 2.909, 4.81, 0.165], [0.086, 9.58, 0.045])
      pipe(b, [s * 3.077, 4.672, -0.155], 9.414, 0.086, steel)
    }
    b.slab(ash, [0, 1.85, -0.03], [5.71, 3.842, 0.238], 0.016)
    b.at([0, 0, 0.108], undefined, () => gate(b, 4.634, 3.04))
    for (const s of [-1, 1]) bumper(b, s * 2.122, 0.927, 1.011)
    b.slab(graphite, [0, 3.903, 0.194], [5.78, 0.292, 0.896], 0.021)
    b.box(steel, [0, 3.979, 0.644], [5.79, 0.084, 0.056])
    for (let row = 0; row < 3; row++)
      for (let i = 0; i < 3; i++) {
        const x = (i - 1) * 1.842,
          y = 4.988 + row * 1.913
        b.slab(shade(safety, 1 - rand() * 0.092), [x, y, 0.04], [1.83, 1.903, 0.201], 0.009, undefined, 0.225)
        for (const s of [-1, 1])
          for (const t of [-1, 1]) {
            b.tube(trim, [x + s * 0.74, y + t * 0.786, 0.146], 0.022, 0.013, [H, 0, 0], 7)
          }
      }
    b.label('sector', [0.182, 6.623, 0.149], [3.66, 3.641], undefined, 0.57, 0, 0xf3ebd7, 0.208)
    b.label('scale', [-2.26, 6.636, 0.149], [0.418, 3.948], undefined, 0.44)
    b.label('jet', [0.12, 9.029, 0.15], [2.717, 0.555], undefined, 0.38)
    for (const x of [-2.167, 2.167]) {
      b.box(iron, [x, 8.748, 0.387], [0.116, 0.41, 0.682])
      fluorescent(b, [x, 8.706, 0.635], 0.625, [1.09, 0, 0], true, 2.31)
    }
    b.box(black, [0, 9.813, 0.131], [6.26, 0.233, 0.452])
  })
  b.at([7.902, 0, -13.612], undefined, () => {
    corrugated(b, [0, 4.831, 0], 4.471, 9.671, iron)
    b.solid([0, 4.68, 0.016], 4.413, 9.36, 0.27)
    for (const y of [2.26, 5.536, 8.734]) {
      vent(b, 0.26, y, 0.19, 1.477)
      b.slab(support, [0, y - 1.583, 0.321], [4.766, 0.18, 0.521])
    }
    for (let i = 0; i < 3; i++) pipe(b, [-1.774 + i * 0.282, 4.8, 0.423], 9.59, 0.111, i ? steel : yellow)
    for (let i = 0; i < 26; i++)
      b.box(black, [0.201, 0.43 + i * 0.135, 0.703], [3.122, 0.049, 0.043], 0, [0.156, 0, 0])
    rail(b, 0, 0, 1.03, 4.178, orange)
    b.solid([0, 0.561, 0.898], 4.146, 1.122, 0.328)
    b.label('warning', [0.492, 0.784, 1.084], [0.497, 0.374])
  })
  b.at([-5.27, 0, -13.66], undefined, () => {
    b.slab(ash, [0, 0.363, 0], [9.071, 0.752, 0.632], 0.032)
    b.solid([0, 0.59, 0], 9.156, 1.18, 0.603)
    b.box(iron, [0, 0.733, 0], [9.24, 0.118, 0.681])
    rail(b, 0, 0.78, 0.021, 9.11, yellow, 0.719)
    b.box(frost, [0, 0.804, -0.127], [9.15, 0.048, 0.29], 0.018)
    b.slab(support, [0, 7.418, 0], [9.758, 0.67, 0.733], 0.027)
    b.box(yellow, [0, 7.562, 0.391], [9.14, 0.167, 0.044])
    b.label('brand', [0, 7.371, 0.403], [2.19, 0.374], undefined, 0.22)
    rail(b, 0, 7.771, 0.16, 9.29, steel, 0.918)
    for (const s of [-1, 1]) {
      b.beam(iron, [s * 4.414, 5.241, 0], [s * 2.31, 7.164, 0], 0.254, 0.39)
      b.beam(steel, [s * 4.195, 5.272, 0.22], [s * 2.338, 6.978, 0.22], 0.053, 0.046)
      b.slab(graphite, [s * 4.403, 3.724, 0], [0.387, 7.469, 0.468])
      b.box(orange, [s * 4.39, 2.429, 0.278], [0.252, 3.366, 0.091])
    }
    for (let i = 0; i < 4; i++)
      hose(
        b,
        [
          [-4.41, 7.252, 0.142],
          [-2.951, 6.46 + i * 0.169, 0.144],
          [0.16, 6.21 + i * 0.218, 0.096],
          [2.781, 6.578 + i * 0.124, 0.094],
          [4.449, 7.425, 0.219],
        ],
        i ? gap : black,
        i ? 0.017 : 0.039,
      )
  })
}

function leftWall() {
  b.at([-9.7, 0, 0], [0, H, 0], () => {
    for (let i = 0; i < 4; i++) {
      const x = -10.26 + 6.84 * i
      b.slab(i === 0 ? gunmetal : ash, [x, 0.37, -0.014], [6.829, 0.744, 0.511], 0.019)
      b.box(iron, [x, 0.772, -0.025], [6.82, 0.096, 0.61])
      b.box(frost, [x, 0.831, -0.155], [6.78, 0.067, 0.312], 0.022)
      rail(b, x, 0.811, 0.084, 6.66, yellow, 0.635)
      for (const f of [-1, 1]) b.box(graphite, [x + f * 3.12, 0.402, 0.257], [0.178, 0.738, 0.058])
      b.label('hazard', [x, 0.501, 0.254], [2.023, 0.133], undefined, 0.69, 0, 0x353839)
      b.slab(iron, [x, 7.77, -0.085], [6.832, 0.438, 0.478], 0.03)
      b.box(steel, [x, 7.577, 0.111], [6.822, 0.095, 0.13])
      b.box(orange, [x, 7.81, 0.175], [6.821, 0.184, 0.078])
      // Braces inset into tall open bays.
      for (const s of [-1, 1]) {
        b.beam(steel, [x + s * 3.339, 4.721, -0.091], [x + s * 0.83, 7.599, -0.091], 0.196, 0.26)
        b.beam(iron, [x + s * 3.242, 5.214, 0.062], [x + s * 1.15, 7.527, 0.062], 0.054, 0.077)
        b.box(black, [x + s * 3.179, 5.08, 0.125], [0.451, 0.431, 0.093], 0, [0, 0, -s * 0.55])
      }
      b.solid([x, 0.722, 0.009], 6.84, 1.444, 0.603)
    }
    pipe(b, [0, 8.206, 0.129], 27, 0.195, iron, [0, 0, H])
    pipe(b, [0, 8.721, 0.143], 27, 0.148, steel, [0, 0, H])
    for (const x of [-13.612, -6.84, 0, 6.84, 13.597]) {
      b.slab(iron, [x, 4.96, -0.009], [0.488, 9.936, 0.638], 0.027)
      b.slab(ash, [x, 1.412, 0.178], [0.78, 2.825, 0.728], 0.039)
      b.solid([x, 1.5, 0.242], 0.813, 3, 0.697)
      b.slab(safety, [x, 1.854, 0.555], [0.642, 1.77, 0.035], 0.011)
      b.box(black, [x, 2.848, 0.214], [0.856, 0.078, 0.764])
      b.box(steel, [x, 5.461, 0.322], [0.251, 5.131, 0.059])
      fluorescent(b, [x, 4.114, 0.405], 1.412, [0, 0, H], false, 0.75)
    }
    b.at([-10.26, 0, 0], undefined, () => {
      corrugated(b, [0, 4.147, -0.37], 6.407, 7.767, graphite)
      b.slab(gunmetal, [0, 2.62, 0.023], [6.407, 3.819, 0.329], 0.027)
      b.label('symbol', [0, 2.521, 0.195], [2.138, 1.72], undefined, 0.65)
      b.slab(iron, [0, 4.547, 0.131], [6.343, 0.334, 0.729])
      pipe(b, [0, 5.417, -0.016], 6.24, 0.255, zinc, [0, 0, H])
      pipe(b, [0, 6.167, -0.016], 6.24, 0.314, red, [0, 0, H])
      for (const s of [-1, 1]) vent(b, s * 2.085, 2.502, 0.258, 0.754)
    })
  })
}

function ops() {
  b.at([9.919, 0, 0], [0, -H, 0], () => {
    b.slab(gunmetal, [0, 1.932, -0.184], [28.24, 4.013, 0.46], 0.024, undefined, 0.432)
    b.solid([0, 1.898, -0.141], 28, 3.8, 0.39)
    for (const x of [-10.2, -3.4, 3.4, 10.2]) {
      b.at([x, 0, 0.07], undefined, () => {
        if (x < 0) {
          gate(b, 4.47, 3.019, x < -7 ? 'way' : null, true)
          b.label('m' + (x < -7 ? 1 : 2), [-2.858, 2.228, 0.009], [0.51, 0.419], undefined, 0.4)
          b.label('warning', [2.876, 1.712, 0.016], [0.398, 0.291])
        } else {
          b.slab(x < 7 ? ash : gunmetal, [0, 1.968, 0.055], [6.481, 3.974, 0.21], 0.016)
          b.slab(x < 7 ? safety : gunmetal, [-1.927, 1.976, 0.179], [2.327, 3.943, 0.065], 0.015)
          b.label(x < 7 ? 'b' : 'c', [-1.985, 2.264, 0.219], [1.139, 1.414], undefined, 0.59)
          b.label('poster', [-0.118, 1.939, 0.181], [0.726, 1.172], undefined, 0.37)
          b.label('service', [1.542, 3.016, 0.181], [1.696, 0.28], undefined, 0.64, 0, 0x383c39)
          ladder(b, 2.739, 0, 0.401, 4.88)
          b.solid([2.754, 2.4, 0.327], 0.884, 4.81, 0.569)
          pipe(b, [0.799, 0.393, 0.354], 4.541, 0.135, iron, [0, 0, H])
          pipe(b, [0.799, 0.758, 0.341], 4.545, 0.092, steel, [0, 0, H])
          fluorescent(b, [-0.542, 3.595, 0.54], 2.927, [1.118, 0, 0], true, 2.449)
        }
      })
    }
    for (let i = -2; i <= 2; i++) {
      const x = 6.8 * i
      b.slab(support, [x, 4.885, 0.263], [0.416, 9.93, 0.643], 0.014)
      b.box(steel, [x, 2.27, 0.605], [0.282, 4.54, 0.088])
      b.box(orange, [x, 1.24, 0.663], [0.242, 2.441, 0.067])
      b.solid([x, 2, 0.49], 0.53, 4, 0.663)
      b.beam(iron, [x, 2.85, 0.372], [x, 3.922, 1.864], 0.209, 0.191)
      b.box(graphite, [x, 3.902, 1.118], [0.249, 0.188, 2.277])
    }
    // Raised walkway with a lit observation room behind it.
    b.slab(graphite, [0, 4.121, 1], [27.87, 0.256, 2.305], 0.019, undefined, 0.5)
    b.box(iron, [0, 4.122, 2.136], [27.84, 0.377, 0.13])
    b.box(steel, [0, 4.298, 2.199], [27.87, 0.057, 0.091])
    for (let i = 0; i < 4; i++) {
      const x = -10.245 + i * 6.83
      rail(b, x, 4.328, 2.129, 6.779, yellow, 1.078)
      b.box(orange, [x, 4.101, 2.212], [5.037, 0.117, 0.048])
      b.label('hazard', [x, 4.101, 2.24], [1.354, 0.112], undefined, 0.51, 0, 0x262524)
      fluorescent(b, [x, 3.976, 2.177], 1.37, [0.415, 0, 0], i === 0, 1.782)
      for (let j = 0; j < 3; j++) b.box(iron, [x + (j - 1) * 2.035, 5.993, 0.338], [0.103, 3.457, 0.216])
    }
    for (let i = 0; i < 12; i++) {
      const x = -12.54 + i * 2.28
      b.box(support, [x, 5.961, 0.305], [0.093, 3.352, 0.176])
      b.slab(iron, [x, 4.666, 0.178], [2.26, 0.822, 0.285], 0.012)
      b.slab(graphite, [x, 7.664, 0.179], [2.269, 0.522, 0.281], 0.01)
      if (i === 0 || i > 9) {
        corrugated(b, [x, 6.23, 0.035], 2.284, 2.462)
        vent(b, x, 6.267, 0.237, 0.878)
      } else {
        b.box(black, [x, 6.167, -1.301], [2.324, 2.673, 0.129])
        b.slab(dark, [x, 6.144, -1.162], [2.233, 2.463, 0.243], 0.015)
        b.box(steel, [x, 6.165, 0.134], [0.062, 2.263, 0.188])
        b.box(iron, [x, 6.982, 0.121], [2.274, 0.077, 0.198])
        b.box(steel, [x, 5.102, 0.241], [2.278, 0.121, 0.437])
        fluorescent(b, [x, 7.238, -0.369], 1.67, [0.76, 0, 0], false, 1.2, false)
        if (i % 2 === 0) {
          b.box(iron, [x, 6.072, -0.978], [1.81, 1.043, 0.125])
          b.label('terminal', [x, 6.072, -0.898], [1.747, 0.972], undefined, 0.1, 1.42)
        } else
          for (const s of [-1, 1]) {
            b.box(iron, [x + 0.469 * s, 5.681, -0.484], [0.83, 0.582, 0.126])
            b.label(
              s > 0 ? 'diag' : 'terminal',
              [x + 0.469 * s, 5.68, -0.415],
              [0.79, 0.48],
              undefined,
              0.2,
              1.263,
            )
          }
        b.piece('officeGlass', () =>
          b.plane(mat(0x397d92, 0.145, 0.42, K.glass, 0.18), [x, 6.246, 0.185], [2.269, 2.335]),
        )
      }
    }
    b.slab(panel, [0, 8.749, 0.18], [28, 1.846, 0.548], 0.029, undefined, 0.447)
    b.slab(blue, [-3.4, 8.631, 0.481], [6.781, 1.501, 0.072])
    b.label('ops', [-3.4, 8.613, 0.523], [4.81, 0.795], undefined, 0.338)
    b.label('brand', [4.447, 8.591, 0.471], [4.851, 0.763], undefined, 0.558, 0, 0x273342)
  })
}

function entrance() {
  b.at([0, 0, 13.783], [0, PI, 0], () => {
    b.slab(gunmetal, [0, 4.882, -0.262], [20.15, 9.862, 0.436], 0.015, undefined, 0.415)
    b.solid([0, 4.83, 0], 20.15, 9.661, 0.32)
    b.slab(ash, [0, 2.447, 0.066], [8.345, 4.899, 0.312], 0.024)
    b.at([0, 0, 0.225], undefined, () => gate(b, 5.913, 3.713))
    for (const s of [-1, 1]) {
      const x = s * 6.968
      corrugated(b, [x, 4.877, 0.037], 5.889, 9.776)
      for (let j = 0; j < 3; j++)
        pipe(b, [x + s * (j * 0.359 + 1.689), 4.817, 0.345], 9.64, 0.137, j === 1 ? red : steel)
      b.slab(iron, [x - s * 0.624, 2.153, 0.196], [4.512, 4.281, 0.237], 0.013)
      b.slab(safety, [s * 3.956, 4.841, 0.453], [0.625, 9.689, 0.584], 0.028)
      vent(b, x - s * 0.618, 6.516, 0.268, 1.942)
      fluorescent(b, [x - s * 0.631, 4.268, 0.459], 2.953, [0.977, 0, 0], true, 2.864)
      b.label('poster', [s * 3.525, 2.122, 0.236], [0.482, 0.831])
      b.label(s > 0 ? 'stow' : 'lift', [x - s * 0.737, 3.432, 0.328], [2.114, 0.394], undefined, 0.55)
      b.box(steel, [x - s * 0.659, 2.797, 0.34], [3.699, 0.063, 0.043])
      b.box(black, [s * 3.194, 1.383, 0.704], [0.255, 0.345, 0.151], 0.013)
      b.label('terminal', [s * 3.194, 1.41, 0.783], [0.196, 0.148], undefined, 0.22, 1.46)
      bumper(b, s * 3.074, 1.161)
    }
    b.slab(iron, [0, 6.377, 0.166], [7.412, 3.131, 0.618], 0.044)
    b.label('brand', [0, 6.229, 0.486], [6.167, 1.009], undefined, 0.319)
    b.box(orange, [0, 5.072, 0.484], [7.392, 0.127, 0.056])
    for (const y of [8.387, 8.843, 9.298]) pipe(b, [0, y, 0.388], 18.112, 0.144, support, [0, 0, H])
    for (const s of [-1, 1]) fluorescent(b, [s * 1.947, 7.683, 0.739], 2.116, [1.171, 0, 0], false, 2.837)
    for (let i = 0; i < 4; i++)
      hose(
        b,
        [
          [-3.97, 7.108, 0.447],
          [-3.672, 5.111, 0.68],
          [-2.223, 4.661, 0.642],
          [0.667, 4.732 + i * 0.075, 0.644],
          [3.871, 5.111, 0.722],
        ],
        black,
        0.022,
      )
  })
}
function structure() {
  // Slotted roof to shape the direct sun and the crepuscular rays.
  for (const z of [-13.612, -6.84, 0, 6.84, 13.612]) {
    b.slab(graphite, [0, 9.617, z], [20.8, 0.531, 0.302], 0.021, undefined, 0.667)
    b.box(steel, [0, 9.892, z], [20.858, 0.076, 0.581])
    b.box(iron, [0, 9.312, z], [20.653, 0.086, 0.546])
    b.box(support, [0, 8.09, z], [19.769, 0.176, 0.244])
    b.box(steel, [0, 7.982, z], [19.89, 0.054, 0.276])
    for (let i = 0; i < 16; i++) {
      const x = -9.775 + i * 1.221
      b.beam(iron, [x, i % 2 ? 8.115 : 9.385, z], [x + 1.225, i % 2 ? 9.385 : 8.115, z], 0.126, 0.146)
      b.box(steel, [x, i % 2 ? 8.201 : 9.288, z], [0.417, 0.217, 0.177])
    }
    for (const s of [-1, 1]) {
      b.beam(support, [s * 9.637, 5.665, z], [s * 7.274, 8.065, z], 0.356, 0.372)
      b.beam(orange, [s * 9.466, 5.552, z + 0.21], [s * 7.126, 7.966, z + 0.21], 0.081, 0.063)
      fluorescent(b, [s * 4.723, 7.912, z], 3.64, [H, 0, 0], false, 3.17)
    }
    b.box(black, [0.2, 7.912, z], [1.61, 0.189, 0.567])
    for (const s of [-1, 1]) b.box(amb, [0.759 * s + 0.2, 7.889, z + 0.306], [0.055, 0.082, 0.043])
  }
  for (const x of [-9.24, -7.77, -4.88, -1.89, 1.729, 4.818, 7.918]) {
    b.box(support, [x, 10.034, 0], [0.264, 0.216, 27.955])
    b.box(zinc, [x, 9.914, 0], [0.302, 0.041, 27.955])
  }
  for (let i = 0; i < 21; i++) {
    const z = -13.466 + i * 1.34
    b.slab(iron, [5.895, 10.219, z], [8.584, 0.172, 1.309], 0, undefined, 0.77)
    b.box(black, [5.894, 10.119, z], [8.591, 0.097, 0.135])
    b.box(iron, [-9.276, 10.246, z], [1.88, 0.141, 1.317])
  }
  for (let i = 0; i < 4; i++) {
    pipe(b, [7.147 + i * 0.581, 8.992, 0.2], 27.533, 0.189, [steel, support, red, steel][i], [H, 0, 0])
    pipe(b, [5.622 + i * 0.291, 9.207, 0.128], 27.612, 0.079, iron, [H, 0, 0])
  }
  for (const x of [-6.678, 5.941]) {
    b.box(graphite, [x, 7.884, 0], [0.291, 0.459, 27.412])
    b.box(steel, [x, 7.642, 0], [0.371, 0.077, 27.415])
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 3; i++) {
        const z = -13.652 + j * 6.837
        const dir = j === 0 ? 0.73 : 0.513
        hose(
          b,
          [
            [x, 7.761, z],
            [x + 0.146, 7.16 + i * 0.172, z + 1.757],
            [x - 0.2, 7.041 - dir + i * 0.271, z + 3.981],
            [x - 0.12, 7.473 + i * 0.097, z + 6.555],
            [x, 7.764, z + 6.755],
          ],
          i ? gap : iron,
          i ? 0.016 : 0.028,
        )
      }
  }
  for (const z of [-6.074, -4.759]) {
    b.slab(trim, [-0.3, 7.26, z], [13.93, 0.642, 0.299], 0.017, undefined, 0.54)
    b.box(orange, [-0.3, 7.21, z + 0.155], [13.652, 0.461, 0.065])
    b.box(graphite, [-0.3, 6.894, z], [13.83, 0.116, 0.509])
    b.box(yellow, [-0.3, 7.616, z], [13.921, 0.104, 0.413])
    for (let i = -6; i < 7; i++) b.box(trim, [i, 7.262, z + 0.205], [0.082, 0.679, 0.152])
  }
  for (const x of [-6.672, 5.951]) {
    b.slab(graphite, [x, 7.243, -5.43], [0.963, 0.929, 2.349], 0.058)
    b.label('hazard', [x, 7.423, -4.239], [0.884, 0.342], undefined, 0.231, 0, 0xffbb27)
    for (const s of [-1, 1]) {
      b.box(amb, [x + s * 0.278, 7.052, -4.226], [0.068, 0.083, 0.045])
      b.flare([x + s * 0.278, 7.052, -4.127], 0xff5115, 0.53, 0.42)
    }
  }
  b.label('jet', [0.5, 7.194, -4.56], [2.455, 0.278], undefined, 0.383)
  winch(b, -4.634, 6.873, -5.39)
  for (const s of [-1, 1]) pipe(b, [s * 2.347, 7.718, -5.411], 1.88, 0.082, iron, [H, 0, 0])
}
function equipment() {
  const olive = paint(0x5c6356)
  // Low silhouettes maintain a clear path between the player and the drones.
  container(b, [-4.087, 0, 5.174], 1.638, 0.866, 1.021, olive, 0.118)
  container(b, [-5.096, 0, 4.341], 1.465, 0.812, 1.016, graphite, -0.07)
  container(b, [-4.894, 0.813, 4.263], 1.254, 0.645, 0.864, olive, -0.183)
  cone(b, -3.082, 5.27, 0.91)
  cone(b, -5.25, 5.786, 1.12)
  barricade(b, [4.746, 0, 4.623], 3.159, -0.21)
  container(b, [5.368, 0, 3.311], 1.683, 0.958, 1.164, blue, 0.032)
  container(b, [5.543, 0.962, 3.356], 1.25, 0.693, 0.911, ivory, -0.148)
  canister(b, 6.089, 5.582, red)
  cone(b, 3.428, 5.659)
  barricade(b, [-5.038, 0, -1.409], 3.411, 0.065, white)
  canister(b, -6.29, -2.455, blue)
  container(b, [-5.377, 0, -2.523], 1.281, 0.866, 1.077, blue, 0.054)
  container(b, [4.278, 0, -2.873], 1.537, 0.969, 1.234, graphite, -0.019)
  container(b, [5.864, 0, -2.853], 1.565, 0.998, 1.141, olive, 0.04)
  container(b, [5.843, 0.999, -2.869], 1.31, 0.882, 1.014, olive, 0.126)
  hauler(b, 7.634, -7.623, -0.099, blue)
  hauler(b, 7.491, -9.521, -0.017, iron)
  container(b, [7.524, 1.731, -9.514], 1.725, 0.91, 1.293, blue, -0.088)
  container(b, [5.797, 0, -8.593], 1.289, 0.794, 1.394, orange, -0.077)
  canister(b, 8.658, -5.395, blue)
  canister(b, 8.263, -4.767)
  canister(b, 8.413, 0.836, red)
  canister(b, 8.633, 1.635, olive)
  terminal(b, [8.758, 0, 4.219], -H)
  cone(b, 7.938, 3.295)
  terminal(b, [-8.864, 0, 10.274], H)
  b.label('warning', [-9.107, 1.842, 6.812], [0.44, 0.334], [0, H, 0])
  b.label('warning', [-9.107, 1.842, -6.84], [0.44, 0.334], [0, H, 0])
  for (const s of [-1, 1]) {
    hauler(b, s * 7.749, 11.771, 0.04 * s, s > 0 ? blue : olive)
    container(b, [s * 5.593, 0, 12.338], 1.778, 0.842, 1.263, olive, -s * 0.039)
    container(b, [s * 5.671, 0.842, 12.384], 1.403, 0.824, 1.169, s > 0 ? olive : graphite, -s * 0.061)
    container(b, [s * 8.766, 0, 7.717], 1.562, 0.916, 1.098, iron, H + s * 0.031)
    bumper(b, 7.657 * s, 6.83)
    bumper(b, 7.657 * s, -6.83)
  }
  hauler(b, -7.622, -9.731, 0.064, olive)
  container(b, [-7.55, 1.722, -9.781], 1.681, 0.875, 1.331, graphite)
  canister(b, -8.362, -8.335, red)
  canister(b, -8.564, -7.623, blue)
  container(b, [-5.688, 0, -9.924], 1.563, 0.861, 0.896, ivory, -0.087)
  container(b, [-3.14, 0, -12.742], 1.878, 0.914, 0.942, blue, -0.006)
  bumper(b, -0.261, -10.984, 1.085)
  cone(b, -1.268, -11.672, 1.123)
  cone(b, -1.509, -11.714, 1.07)
  const cables = [
    [
      [8.81, 0.18, 4.281],
      [7.927, 0.05, 4.428],
      [7.416, 0.05, 5.514],
      [7.707, 0.05, 6.334],
      [7.124, 0.05, 7.514],
      [5.441, 0.05, 7.887],
      [4.629, 0.05, 7.41],
      [4.738, 0.05, 5.128],
    ],
    [
      [-9.17, 0.23, 10.672],
      [-8.148, 0.051, 10.648],
      [-7.381, 0.051, 9.52],
      [-5.217, 0.051, 9.038],
      [-4.631, 0.051, 8.172],
      [-5.028, 0.051, 6.773],
      [-4.318, 0.051, 5.567],
    ],
    [
      [-9.211, 0.062, -0.558],
      [-7.768, 0.044, -0.562],
      [-6.211, 0.044, 0.471],
      [-5.216, 0.044, 0.561],
      [-4.457, 0.044, -0.044],
      [-4.452, 0.044, -1.233],
    ],
    [
      [9.167, 0.211, -4.871],
      [7.791, 0.048, -3.421],
      [7.01, 0.048, -3.564],
      [6.57, 0.048, -4.669],
      [5.559, 0.048, -4.781],
      [5.243, 0.048, -3.218],
    ],
  ]
  for (const points of cables) {
    hose(b, points, black, 0.044)
    hose(
      b,
      points.map(([x, y, z]) => [x - 0.102 + rand() * 0.051, y - 0.013, z - 0.11 + rand() * 0.068]),
      trim,
      0.026,
    )
  }
  for (const [x, z] of [
    [-8.411, -0.491],
    [7.713, 6.172],
    [-5.017, 8.487],
  ])
    for (let i = 0; i < 4; i++)
      b.torus(black, [x + 0.041 * i, 0.042 + i * 0.038, z], 0.414 + rand() * 0.064, 0.029, floor, 30, 6)
}

function apron() {
  // Distant repeater towers, a communications dish, service decks and snow banks.
  const coldSteel = paint(0x8795a0)
  function mast(x, z, height) {
    b.at([x, -4, z], [0, 0.38, 0], () => {
      for (const s of [-1, 1])
        for (const t of [-1, 1]) {
          b.beam(red, [s * 0.481, 0, t * 0.484], [s * 0.251, height, t * 0.254], 0.065)
          for (let i = 0; i < 10; i++) {
            const a = (height * i) / 10,
              f = i % 2 ? -1 : 1,
              d = 0.467 - 0.021 * i
            if (s === 1)
              b.rod(
                i % 3 ? coldSteel : orange,
                [s * f * d, a, t * d],
                [-s * f * (d - 0.017), a + height / 10, t * d],
                0.032,
                5,
              )
            if (t === 1)
              b.rod(
                i % 3 ? coldSteel : orange,
                [s * d, a, t * f * d],
                [s * d, a + height / 10, -t * f * (d - 0.017)],
                0.032,
                5,
              )
          }
        }
      b.rod(iron, [0, height, 0], [0, height + 2.176, 0], 0.065, 8, 0.021)
      b.tube(amb, [0, height + 2.182, 0], 0.102, 0.265)
      b.flare([0, height + 2.281, 0], 0xff3108, 0.816, 0.96)
      for (const i of [1, 2, 3]) b.box(white, [0, height - i * 1.869, 0.327], [0.573, 1.13, 0.124])
      for (const s of [-1, 1]) b.rod(iron, [s * 0.28, height - 1, 0], [s * 6.462, 0, 0], 0.02, 6)
    })
  }
  mast(-9.13, -24.934, 10.416)
  mast(-18.511, 5.566, 13.964)
  mast(-30.458, -17.421, 7.548)
  for (const [x, z, w, d, h] of [
    [-14.736, -16.824, 6.917, 7.114, 4.138],
    [-19.477, 10.781, 9.071, 8.724, 6.316],
    [-8.14, -23.764, 10.386, 4.138, 2.8],
    [-22.765, -4.423, 7.816, 7.655, 2.288],
  ]) {
    b.at([x, h - 4, z], [0, 0.173, 0], () => {
      b.box(ash, [0, -3, 0], [w, 6, d])
      b.box(blue, [0, -0.681, 0], [w + 0.08, 0.746, d + 0.08])
      b.box(frost, [0, 0.016, 0], [w + 0.191, 0.25, d + 0.154], 0.064)
      rail(b, 0, 0.146, d * 0.482, w - 0.116, red, 0.875)
      for (const s of [-1, 1]) {
        b.box(iron, [s * w * 0.342, 0.437, 0], [1.614, 0.655, 2.411])
        b.box(frost, [s * w * 0.342, 0.814, 0], [1.664, 0.165, 2.461], 0.033)
        b.tube(steel, [s * w * 0.177, 0.817, -1.214], 0.221, 1.68)
      }
    })
  }
  b.node('dish', [-14.171, 0.762, -14.761])
  b.piece('dish', () =>
    b.at([-14.171, 0.762, -14.761], [0.83, -0.314, 0], () => {
      b.tube(iron, [0, 0.63, 0], 0.276, 1.4, undefined, 16, 0.47)
      b.tube(ivory, [0, 1.364, 0], 0.651, 0.27, undefined, 32, 0.831)
      b.tube(frost, [0, 1.506, 0], 0.575, 0.048, undefined, 48)
      const bowl = Array.from({ length: 10 }, (_, i) => {
        const t = i / 9
        return new T.Vector2(0.561 + 1.285 * t, 1.527 + 0.459 * (0.43 + 0.57 * t) * t)
      })
      b.add(new T.LatheGeometry(bowl, 48), ivory, [0, -0.038, 0])
      b.add(new T.LatheGeometry(bowl.reverse(), 48), white, [0, 0, 0])
      b.torus(iron, [0, 1.986, 0], 1.853, 0.037, [H, 0, 0], 48, 6)
      for (let i = 0; i < 12; i++) {
        const a = (i * TAU) / 12
        const pt = (r, y) => [r * Math.cos(a), y, r * Math.sin(a)]
        b.rod(steel, pt(0.512, 1.301), pt(1.862, 1.965), 0.052, 7, 0.024)
        if (i % 3 === 0) {
          b.rod(iron, pt(1.844, 1.98), [0, 3.389, 0], 0.026, 7)
          b.rod(orange, pt(1.742, 2.065), pt(1.574, 2.192), 0.035, 7)
        }
      }
      b.tube(red, [0, 3.417, 0], 0.247, 0.37, undefined, 12)
      b.tube(iron, [0, 3.61, 0], 0.251, 0.049, undefined, 16)
      b.tube(white, [0, 3.68, 0], 0.135, 0.121, undefined, 12)
    }),
  )
  b.tube(steel, [-14.171, 0.368, -14.761], 0.581, 1.02, undefined, 12, 0.472)
  b.tube(iron, [-14.171, 0.962, -14.761], 0.491, 0.155, undefined, 16)
  b.tube(orange, [-14.171, 0.783, -14.761], 0.517, 0.072, undefined, 16)
  b.box(iron, [-10.26, 0.163, 0], [1.56, 0.419, 27.981])
  b.box(frost, [-10.42, 0.421, 0], [1.24, 0.146, 27.933])
  b.box(iron, [-5.31, 0.174, -14.289], [9.33, 0.364, 1.27])
  b.box(frost, [-5.31, 0.412, -14.383], [9.32, 0.141, 1.19])
  for (const x of [-9.172, -7.991, -3.427, -2.246]) {
    b.box(iron, [x, 1.428, -14.363], [0.089, 2.21, 0.088])
    b.box(red, [x, 2.241, -14.363], [0.133, 0.551, 0.132])
  }
}

ground()
tower()
leftWall()
ops()
entrance()
structure()
equipment()
b.piece('exterior', apron)
b.save()
