/** Cut the threshold out of the hangar itself so the long move from the
 * Vesper to the bridge can be made with one lens in a continuous world. */
import {
  T,
  H,
  K,
  PI,
  cast,
  contour,
  dice,
  emit,
  gap,
  geom,
  mat,
  rubber,
  shade,
  steel,
  zinc,
  black,
  orange,
  yellow,
  white,
} from './lib.mjs'
import {
  blue,
  graphite,
  iron,
  ivory,
  red,
  frost,
  rail,
  fluorescent,
  hose,
  ladder,
  pipe,
  vent,
  corrugated,
  container,
  bumper,
  cone,
} from './props.mjs'
import { bridge, gate, hinges } from '../src/shared.ts'

const rand = dice(6342)
const road = [-H, 0, 0],
  axle = [H, 0, 0]
const wall = cast(0x727d81),
  plaster = cast(0xc5c5b9),
  oxide = cast(0xd55522)
const enamel = mat(0x45535b, 0.411, 0.36, K.paint, 0.715)
const carbon = mat(0x28333a, 0.535, 0.26, K.paint, 0.64)
const edging = mat(0x95a3a6, 0.32, 0.72, K.steel, 0.68)
const gasket = rubber(0x161b1f)
const slat = mat(0x363f45, 0.48, 0.38, K.drain, 0.51)
const alarm = emit(0xff2605, 6.8)
const amber = emit(0xff7320, 4.31)
const sides = [-1, 1]

function fastener(b, x, y, z, r = 0.019) {
  b.tube(gasket, [x, y, z], r * 1.31, r * 0.37, axle, 12)
  b.tube(edging, [x, y, z + r * 0.23], r, r * 0.48, axle, 6)
  b.tube(gap, [x, y, z + r * 0.489], r * 0.493, r * 0.091, axle, 6)
}

// Interchangeable strike panels. The damaged sheet has a real opening, torn
// faces and ribs so oblique views, moving shadows and ray hits all agree.
function tornPanel(b, w, p, f) {
  const rand = dice(5358),
    count = 83
  const rim = Array.from({ length: count }, (_, i) => {
    const a = (2 * PI * i) / count
    const r = 0.906 + 0.077 * Math.sin(5 * a) + 0.049 * Math.cos(8 * a) + 0.125 * (rand() - 0.5)
    return [0.294 + 0.222 * Math.cos(a) * r, 1.368 + 0.163 * Math.sin(a) * r]
  })
  function cut(material, x, y, z, width, height, depth, scale) {
    const hole = rim.map(([u, v]) => [(u - 0.294) * scale + 0.294 - x, (v - 1.368) * scale + 1.368 - y])
    b.prism(material, [x, y, z], contour(width, height, 0.007), depth, 0.0016, undefined, [hole])
  }
  cut(carbon, w / 2 + 0.006, (p - 0.133) / 2, 0.008, w, p - 0.173, 0.178, 1.033)
  cut(enamel, 0.559, 1.26, 0.108, 1.065, 0.91, (f - 0.108) * 2, 1.121)
  cut(iron, w / 2 + 0.006, 1.479, -0.089, w - 0.082, 0.624, 0.038, 1.049)
  b.box(black, [0.931, 1.479, -0.108], [0.795, 0.087, 0.039], 0.011)
  b.box(iron, [0.494, 1.479, -0.141], [0.106, 0.084, 0.026], 0.005, [0.097, -0.629, 0.061])
  // Thin curls of exposed substrate on the far side and little triangular
  // fins around the front. Winding is explicit so both faces catch light.
  for (const s of sides) {
    for (let i = 0; i < count; i++) {
      const [x, y] = rim[i],
        [u, v] = rim[(i + 1) % count]
      const a = s > 0 ? 1.124 : 1.051
      const lift = rand() ** 1.7 * (s > 0 ? 0.037 : 0.075)
      const z = s > 0 ? 0.123 : -0.11
      const points = [
        0.294 + (x - 0.294) * a,
        1.368 + (y - 1.368) * a,
        z,
        0.294 + (u - 0.294) * a,
        1.368 + (v - 1.368) * a,
        z,
        (x + u) * 0.5 + (rand() - 0.5) * 0.021,
        (y + v) * 0.5 + (rand() - 0.5) * 0.018,
        z + s * lift,
      ]
      const m = i % 3 === 0 ? edging : steel
      b.add(geom(points, [0, 1, 2]), m, [0, 0, 0])
      b.add(geom(points, [2, 1, 0]), m, [0, 0, 0])
    }
  }
}

function leaf(b, { side: s, name, angle }) {
  const x = s * gate.halfWidth,
    w = gate.halfWidth - 0.013
  const p = gate.portY,
    h = gate.height,
    f = gate.skin
  b.node(name, [x, 0, gate.z])
  // Model in the final, kicked-in pose. The runtime temporarily swings the
  // hinges back to closed. Thus ray casting and the bake share one mesh.
  b.piece(name, () =>
    b.at([x, 0, gate.z], [0, angle, 0], () =>
      b.at([-x, 0, 0], undefined, () => {
        b.at(
          [0, 0, 0],
          undefined,
          () => {
            const W = w / 2 + 0.006
            const slab = (m, a, bottom, end, top, r = 0.008) => {
              b.slab(
                m,
                [(a + end) * 0.5, (bottom + top) * 0.5, 0.008],
                [end - a, top - bottom, 0.178],
                r,
                undefined,
                0.133,
              )
            }
            const face = () => {
              slab(carbon, 0.006, 0.02, w + 0.006, p - 0.153)
              b.slab(enamel, [0.559, 1.26, 0.108], [1.065, 0.91, (f - 0.108) * 2], 0.006, undefined, 0.076)
              b.slab(iron, [W, 1.479, -0.089], [w - 0.082, 0.624, 0.038], 0.006)
              b.box(black, [W, 1.479, -0.108], [w - 0.087, 0.087, 0.039], 0.012)
            }
            if (s > 0) {
              b.piece('sealed', face)
              b.piece('ruptured', () => tornPanel(b, w, p, f))
            } else face()
            slab(carbon, 0.006, p + 0.153, w + 0.006, h - 0.002)
            slab(carbon, 0.006, p - 0.153, 0.224, p + 0.153)
            slab(carbon, 0.876, p - 0.153, w + 0.006, p + 0.153)
            // Heavy inset kick plates.
            b.slab(shade(enamel, 0.935), [0.559, 0.377, 0.108], [1.065, 0.68, 0.026], 0.006, undefined, 0.126)
            b.slab(shade(enamel, 1.067), [0.559, 2.573, 0.108], [1.065, 0.762, 0.026], 0.007, undefined, 0.108)
            b.slab(iron, [1.229, 1.509, 0.099], [0.266, 2.974, 0.094], 0.013)
            b.slab(orange, [1.239, 1.519, 0.147], [0.162, 2.91, 0.013], 0.005)
            b.box(edging, [0.022, 1.516, 0.109], [0.023, 2.948, 0.031], 0.004)
            b.box(gap, [0.01, 1.516, 0.094], [0.009, 2.951, 0.029])
            b.box(gap, [0.565, 0.761, 0.097], [1.078, 0.087, 0.017], 0.005)
            b.box(steel, [0.562, 0.768, 0.109], [1.055, 0.052, 0.019], 0.004)
            for (let j = 0; j < 3; j++) {
              const y = 0.331 + j * 1.179
              b.box(black, [1.222, y, 0.145], [0.302, 0.184, 0.073], 0.013)
              b.box(steel, [1.18, y, 0.182], [0.163, 0.126, 0.017], 0.007)
              fastener(b, 1.177, y, 0.191, 0.027)
              b.tube(black, [1.354, y, 0.188], 0.054, 0.162, undefined, 16)
              for (const k of sides) b.tube(zinc, [1.354, y + k * 0.053, 0.188], 0.057, 0.029)
            }
            for (const a of [0.078, 1.043]) {
              for (const y of [0.108, 0.653, 0.867, 1.643, 2.264, 2.883]) fastener(b, a, y, f, 0.014)
            }
            for (let j = 0; j < 4; j++) {
              const y = 0.394 + j * 0.061
              b.box(gap, [0.555, y, 0.121], [0.653, 0.042, 0.006], 0.002)
              b.box(iron, [0.556, y + 0.009, 0.135], [0.672, 0.028, 0.044], 0.004, [0.46, 0, 0])
            }
            for (const z of [-0.096, 0.125]) {
              const a = z > 0 ? 1 : -1
              b.prism(gasket, [gate.portX, p, z], contour(0.862, 0.481, 0.072), 0.052, 0.004, undefined, [
                contour(0.635, 0.304, 0.047),
              ])
              b.prism(
                steel,
                [gate.portX, p, z + 0.029 * a],
                contour(0.799, 0.428, 0.059),
                0.025,
                0.004,
                undefined,
                [contour(0.663, 0.321, 0.043)],
              )
              b.prism(
                black,
                [gate.portX, p, z + 0.043 * a],
                contour(0.739, 0.372, 0.042),
                0.012,
                0.003,
                undefined,
                [contour(0.645, 0.307, 0.041)],
              )
            }
            for (const k of sides)
              for (const d of sides) fastener(b, gate.portX + k * 0.364, p + 0.154 * d, 0.165, 0.011)
            // Latching block sits beside, not underneath, the magnetic prop.
            b.prism(black, [0.908, 1.268, 0.146], contour(0.236, 0.439, 0.032), 0.068, 0.006)
            b.prism(steel, [0.908, 1.268, 0.176], contour(0.19, 0.402, 0.02), 0.019, 0.005)
            b.box(gap, [0.909, 1.251, 0.19], [0.138, 0.284, 0.017], 0.005)
            b.box(gap, [0.919, 1.433, 0.185], [0.127, 0.036, 0.012], 0.005)
            for (let i = 0; i < 4; i++)
              b.box(alarm, [0.88 + i * 0.026, 1.433, 0.196], [0.019, 0.017, 0.007], 0.002)
            b.rod(black, [0.886, 1.368, 0.193], [0.886, 1.343, 0.273], 0.024)
            b.rod(black, [0.886, 1.159, 0.194], [0.886, 1.176, 0.273], 0.024)
            b.rod(zinc, [0.886, 1.165, 0.274], [0.886, 1.352, 0.274], 0.023)
            b.tube(gasket, [0.886, 1.258, 0.274], 0.025, 0.136)
            for (const y of [0.359, 2.61]) {
              b.slab(iron, [W, y, -0.089], [w - 0.082, 0.624, 0.038], 0.006)
              b.box(black, [W, y, -0.108], [w - 0.087, 0.087, 0.039], 0.012)
            }
          },
          [s, 1, 1],
        )
        // Use real atlas charts so weathering, depth of field and the glancing
        // spill from the red interlock lamps also reach the lettering.
        b.label('hazard', [s * 0.56, 0.221, f + 0.001], [0.935, 0.086], undefined, 0.57, 0, 0xf6b332)
        b.label('stripe', [s * 0.448, 0.943, f + 0.001], [0.535, 0.085], undefined, 0.42, 0, 0xcccdbd)
        if (s < 0) {
          b.label('symbol', [-0.562, 2.572, f + 0.001], [0.561, 0.458], undefined, 0.499, 0, 0xe6e1d1)
          b.label('warning', [-0.363, 1.314, f + 0.001], [0.354, 0.261], undefined, 0.293)
        } else {
          b.label('sector', [0.56, 2.578, f + 0.001], [0.48, 0.509], undefined, 0.487, 0, 0xe9e5d6)
          b.label('locked', [0.414, 1.614, f + 0.001], [0.552, 0.08], undefined, 0.217)
          b.label('serial', [0.581, 1.081, f + 0.001], [0.189, 0.068], undefined, 0.26)
        }
      }),
    ),
  )
}

export function bulkhead(b) {
  const half = 1.485
  for (const s of sides) {
    b.slab(wall, [(s * (10.08 + half)) / 2, 4.87, 14.028], [10.08 - half, 9.87, 0.461], 0.016, undefined, 0.433)
    b.slab(plaster, [(s * (4.18 + half)) / 2, 2.448, 13.686], [4.18 - half, 4.899, 0.312], 0.024)
    b.solid([s * 5.68, 4.86, 13.91], 8.66, 9.72, 1.03)
    b.solid([s * 1.499, 1.559, 13.22], 0.416, 3.122, 1.625)
    b.slab(black, [s * 1.491, 1.566, 13.967], [0.212, 3.13, 0.913], 0.015)
    b.slab(iron, [s * 1.667, 1.611, 13.939], [0.283, 3.222, 1.036], 0.026)
    b.box(steel, [s * 1.44, 1.561, 13.453], [0.076, 3.122, 0.096], 0.012)
    b.box(orange, [s * 1.665, 1.45, 13.402], [0.153, 2.883, 0.069], 0.009)
    b.box(steel, [s * 1.443, 1.56, 14.451], [0.112, 3.12, 0.131], 0.011)
    b.box(gap, [s * 1.655, 1.731, 14.479], [0.205, 1.947, 0.058], 0.019)
    for (const y of [1.258, 2.439]) b.box(alarm, [s * 1.655, y, 14.519], [0.041, 0.442, 0.036], 0.012)
    for (let i = 0; i < 5; i++) fastener(b, s * 1.439, 0.3 + i * 0.612, 14.521, 0.023)
    for (let i = 0; i < 7; i++)
      b.box(i % 2 ? black : yellow, [s * 1.663, 0.072 + i * 0.123, 14.475], [0.254, 0.127, 0.067], 0.004)
    b.flare([s * 1.655, 2.431, 14.551], 0xff3113, 0.771, 0.77)
    b.light([s * 1.594, 2.413, 14.644], 0xff2612, 0.49, 2.2)
  }
  b.slab(wall, [0, 6.422, 14.029], [half * 2, 6.786, 0.461], 0.012)
  b.slab(plaster, [0, 3.966, 13.689], [2 * half, 1.866, 0.318], 0.014)
  b.slab(black, [0, 3.195, 13.948], [3.391, 0.321, 1.117], 0.021)
  b.slab(iron, [0, 3.386, 13.379], [3.742, 0.701, 0.256], 0.023)
  b.label('exit', [0, 3.382, 13.244], [1.057, 0.324], [0, PI, 0], 0.48)
  fluorescent(b, [0, 3.792, 13.169], 2.228, [0.903, PI, 0, 'YXZ'], false, 1.891)
  b.slab(steel, [0, 0.016, 13.99], [2.929, 0.033, 0.596], 0.008)
  b.slab(slat, [0, 0.036, 13.967], [2.827, 0.013, 0.412], 0.004)
  for (const hinge of hinges) leaf(b, hinge)
}

function facade(b) {
  b.slab(oxide, [0, 6.657, 14.379], [6.36, 6.544, 0.289], 0.034)
  for (const s of sides) {
    b.slab(plaster, [s * 2.462, 1.818, 14.383], [1.359, 3.682, 0.239], 0.016)
    b.box(steel, [s * 3.214, 4.876, 14.453], [0.162, 9.856, 0.285])
    b.slab(iron, [s * 3.508, 4.87, 14.337], [0.489, 9.887, 0.619], 0.028)
    corrugated(b, [s * 6.872, 4.858, 14.288], 6.26, 9.794, enamel)
    b.slab(orange, [s * 3.501, 3.622, 14.672], [0.345, 6.881, 0.081], 0.028)
    for (const y of [2.547, 6.876]) vent(b, s * 5.846, y, 14.442, 1.548)
    for (let i = 0; i < 4; i++)
      pipe(b, [s * (7.913 + i * 0.41), 4.917, 14.524], 9.869, 0.139, i === 2 ? red : steel)
    for (let i = 0; i < 4; i++) {
      const y = 1.179 + i * 2.358
      b.box(iron, [s * 9.671, y, 14.529], [0.35, 2.351, 0.174])
      b.box(orange, [s * 9.677, y, 14.625], [0.235, 2.238, 0.057])
    }
    b.slab(iron, [s * 6.859, 4.553, 14.637], [6.212, 0.571, 0.699], 0.017)
    b.label('hazard', [s * 6.881, 4.571, 14.991], [4.823, 0.281], undefined, 0.566, 0, 0xffac20)
    rail(b, s * 6.815, 4.854, 14.884, 6.087, yellow, 0.874)
    pipe(b, [s * 2.971, 1.796, 14.667], 3.584, 0.108, iron)
    pipe(b, [s * 2.772, 1.807, 14.633], 3.611, 0.068, orange)
    b.slab(iron, [s * 2.301, 0.41, 14.611], [0.771, 0.82, 0.262], 0.022)
    b.label(s > 0 ? 'a' : 'b', [s * 2.297, 2.681, 14.507], [0.582, 0.51], undefined, 0.537, 0, 0x24313a)
    b.label('hazard', [s * 2.265, 0.484, 14.749], [0.586, 0.174], undefined, 0.34, 0, 0xf2a438)
    b.box(black, [s * 2.497, 3.722, 14.967], [0.207, 0.276, 1.082], 0.017)
    b.beam(steel, [s * 2.504, 3.259, 14.469], [s * 2.504, 3.731, 15.383], 0.131, 0.125, 0.006)
    hose(
      b,
      [
        [s * 3.206, 4.833, 14.812],
        [s * 2.82, 4.383, 14.68],
        [s * 2.271, 4.144, 14.913],
        [s * 1.243, 3.918, 14.912],
      ],
      black,
      0.037,
    )
    for (const y of [4.215, 6.433, 8.64]) b.box(iron, [s * 2.767, y, 14.554], [0.429, 0.088, 0.103])
    fluorescent(b, [s * 2.617, 5.772, 14.698], 1.953, [0.52, 0, H], false, 1.74)
    b.slab(black, [s * 1.622, 3.422, 14.713], [0.368, 0.459, 0.339], 0.038)
    b.tube(steel, [s * 1.622, 3.422, 14.886], 0.151, 0.081, axle, 28)
    b.tube(gap, [s * 1.622, 3.422, 14.938], 0.131, 0.039, axle, 28)
    b.sphere(alarm, [s * 1.622, 3.422, 14.953], [0.105, 0.105, 0.044])
    b.light([s * 1.622, 3.43, 15.157], 0xff2205, 1.051, 2.484)
    b.flare([s * 1.622, 3.422, 15.021], 0xff3011, 1.387, 1.308)
    b.box(iron, [s * 1.571, 9.031, 14.594], [3.109, 0.641, 0.233])
    b.box(frost, [s * 1.572, 9.384, 14.615], [3.111, 0.136, 0.324], 0.041)
  }
  for (const y of [4.326, 7.076, 8.564]) b.box(iron, [0, y, 14.523], [6.233, 0.023, 0.021])
  for (const x of [-1.912, 0.031, 1.978]) b.box(iron, [x, 6.297, 14.517], [0.017, 4.733, 0.029])
  b.label('sector', [0, 6.084, 14.544], [3.554, 3.323], undefined, 0.512, 0, 0xf7ebd8, 0.179)
  b.label('brand', [0.027, 8.124, 14.548], [2.491, 0.393], undefined, 0.382)
  b.slab(graphite, [0, 3.422, 14.655], [3.996, 0.591, 0.319], 0.022)
  b.label('way', [0, 3.432, 14.818], [2.675, 0.372], undefined, 0.187, 0.846)
  b.slab(iron, [0, 3.818, 14.95], [5.997, 0.191, 1.373], 0.016)
  b.slab(steel, [0, 3.859, 15.633], [6.074, 0.167, 0.112], 0.012)
  b.slab(frost, [0, 3.949, 15.118], [6.072, 0.083, 1.133], 0.028)
  fluorescent(b, [0, 3.717, 15.401], 2.485, [1.926, 0, 0], false, 4.89)
  b.slab(orange, [2.28, 1.707, 14.554], [0.528, 0.883, 0.091], 0.02)
  b.slab(black, [2.287, 1.723, 14.611], [0.447, 0.723, 0.158], 0.021)
  b.label('terminal', [2.289, 1.83, 14.693], [0.391, 0.303], undefined, 0.14, 1.942)
  for (let i = 0; i < 4; i++)
    for (let j = 0; j < 3; j++)
      b.box(
        i === 3 && j === 2 ? amber : steel,
        [2.202 + j * 0.064, 1.616 - i * 0.052, 14.702],
        [0.057, 0.042, 0.016],
        0.004,
      )
  b.label('poster', [-2.273, 1.624, 14.508], [0.502, 0.838], undefined, 0.366)
  for (let i = 0; i < 2; i++)
    hose(
      b,
      [
        [2.15 + i * 0.132, 1.408, 14.63],
        [2.18 + i * 0.052, 0.99, 14.681],
        [2.353 + i * 0.081, 0.897, 14.642],
        [2.407 + i * 0.071, 0.66, 14.644],
      ],
      black,
      0.021,
    )
  ladder(b, 4.184, 0, 14.927, 5.733)
  b.slab(iron, [0, 9.762, 14.385], [20.385, 0.333, 0.715], 0.026)
  rail(b, 0, 9.933, 14.549, 20.23, orange, 0.89)
}

const snow = mat(0xe4edf0, 0.72, 0.01, K.snow, 0.33)
function bank(b, x, z, w, d, height, base = 0) {
  // Deformed banks only at the edges. Flatten and feather the margins
  // where boots or hot pipework have cleared the middle of the bridge.
  const g = new T.PlaneGeometry(w, d, Math.ceil(w / 0.082), Math.ceil(d / 0.084))
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const u = p.getX(i),
      v = p.getY(i)
    const r = Math.hypot((u * 2) / w, (v * 2) / d)
    const n =
      0.127 * Math.sin(x * 4.8 + u * 6.2 + Math.cos(v * 5.7)) +
      0.12 * Math.sin(z * 1.899 - v * 7.9 + Math.cos(u * 10.31)) +
      0.171 * rand()
    const rim = Math.max(0, 1.04 - r * r)
    p.setZ(i, height * rim * (0.76 + n) - 0.023)
  }
  g.computeVertexNormals()
  b.add(g, snow, [x, base, z], road)
}

export function accessBridge(b) {
  facade(b)
  const w = bridge.halfWidth,
    length = bridge.end - 14
  const concrete = mat(0x768189, 0.55, 0.064, K.ground, 0.61)
  b.slab(graphite, [0, -0.344, 19.164], [w * 2 + 0.11, 0.647, length + 0.127], 0.024, undefined, 0.8)
  b.piece('floor', () => {
    for (let i = 0; i < 5; i++) {
      for (let j = 0; j < 4; j++)
        b.plane(
          shade(concrete, 0.911 + 0.128 * rand()),
          [((j - 1.5) * w) / 2, 0, 14 + ((i + 0.5) * length) / 5],
          [w * 0.5 - 0.013, length / 5 - 0.011],
          road,
          0.126,
        )
    }
  })
  b.solid([0, 0.63, bridge.end], 2 * w, 1.269, 0.323)
  rail(b, 0, 0, bridge.end - 0.044, w * 2, orange, 1.214)
  b.slab(wall, [0, 0.318, bridge.end - 0.12], [w * 2, 0.636, 0.292], 0.021)
  b.box(iron, [0, 0.645, bridge.end - 0.119], [w * 2, 0.064, 0.339])
  b.slab(frost, [0, 0.71, bridge.end - 0.122], [w * 2, 0.086, 0.315], 0.039)
  for (const s of sides) {
    b.at([s * (w - 0.085), 0, 14 + length / 2], [0, H, 0], () => rail(b, 0, 0.146, 0, length, orange, 0.997))
    b.solid([s * (w - 0.071), 0.618, 19.185], 0.294, 1.231, length)
    b.slab(iron, [s * (w - 0.105), 0.106, 19.169], [0.237, 0.211, length], 0.026)
    b.box(yellow, [s * (w - 0.234), 0.144, 19.171], [0.034, 0.061, length])
    for (let k = 0; k < 8; k++) {
      const z = 14.192 + k * 1.431
      b.box(black, [s * (w - 0.153), 0.726, z], [0.139, 1.284, 0.155], 0.01)
      b.box(orange, [s * (w - 0.153), 1.103, z], [0.15, 0.473, 0.167], 0.008)
      b.box(white, [s * (w - 0.153), 1.237, z], [0.157, 0.092, 0.171])
      b.box(amber, [s * (w - 0.153), 1.394, z], [0.103, 0.073, 0.135], 0.024)
      b.box(iron, [s * (w - 0.153), 1.437, z], [0.12, 0.022, 0.146], 0.006)
      b.flare([s * (w - 0.153), 1.381, z + 0.092], 0xff7c1d, 0.49, 0.59)
      bank(
        b,
        s * (w - 0.471),
        z + 0.501,
        1.096 + rand() * 0.433,
        1.996 + rand() * 0.541,
        0.157 + rand() * 0.179,
      )
    }
    for (let i = 0; i < 5; i++) {
      const z = 14 + ((i + 0.5) * length) / 5
      b.plane(slat, [s * 2.087, 0.005, z], [0.266, length / 5 - 0.034], road, 0.181)
      for (const delta of [-0.149, 0.149])
        b.plane(steel, [s * (2.087 + delta), 0.006, z], [0.023, length / 5 - 0.007], road, 0.22)
      b.plane(yellow, [s * 1.524, 0.004, z], [0.069, length / 5 - 0.009], road, 0.175)
      b.plane(white, [s * 1.692, 0.004, z - 0.887], [0.322, 0.097], road, 0.119)
    }
    b.slab(plaster, [s * 2.478, 0.566, 15.913], [1.137, 1.146, 0.453], 0.035)
    b.solid([s * 2.478, 0.64, 15.913], 1.137, 1.28, 0.504)
    b.slab(oxide, [s * 2.482, 1.043, 15.917], [1.15, 0.265, 0.471], 0.017)
    b.label('hazard', [s * 2.478, 1.039, 16.159], [1.103, 0.186], undefined, 0.55, 0, 0x141d23)
    b.slab(steel, [s * 2.482, 1.192, 15.911], [1.164, 0.061, 0.477], 0.009)
    bank(b, s * 2.58, 15.95, 1.005, 0.381, 0.13, 1.231)
    bumper(b, 1.759 * s, 15.063, 1.131)
    b.solid([s * 1.759, 0.61, 15.063], 0.202, 1.22, 0.202)
    bank(b, s * 2.394, 14.861, 2.053, 1.447, 0.269)
    bank(b, s * 1.63, 14.477, 1.426, 0.744, 0.212)
    bank(b, s * 2.542, 16.266, 2.099, 0.941, 0.191)
    bank(b, s * 1.882, 24.002, 4.118, 1.44, 0.318)
    for (let i = 0; i < 22; i++) {
      const px = 1.89 + rand() * 1.639,
        pz = 14.9 + rand() * 9.01
      b.sphere(
        snow,
        [s * px, -0.014, pz],
        [rand() * 0.174 + 0.051, 0.03 + rand() * 0.049, rand() * 0.334 + 0.084],
        [0, 0.49 * rand(), 0],
        9,
        5,
      )
    }
  }
  b.label('limit', [0, 0.006, 15.568], [2.927, 0.29], road, 0.697, 0, 0xffc15e)
  b.label('sector', [0, 0.007, 20.388], [1.634, 1.576], road, 0.848, 0, 0xe0ded4, 0.093)
  for (const z of [16.985, 17.432, 17.879])
    for (const s of sides)
      b.plane(white, [s * 0.251, 0.005, z], [0.594, 0.097], [-H, s * -0.531, 0, 'YXZ'], 0.15)
  container(b, [-2.954, 0, 17.792], 1.172, 0.833, 1.491, blue, 0.057)
  container(b, [-2.989, 0.837, 17.799], 1.024, 0.646, 1.212, ivory, -0.153)
  container(b, [2.937, 0, 20.911], 1.189, 0.872, 1.924, graphite, -0.071)
  bank(b, -2.99, 17.87, 1.118, 1.137, 0.113, 1.485)
  bank(b, 2.933, 20.948, 1.333, 1.988, 0.197, 0.881)
  cone(b, -1.92, 16.724)
  cone(b, 2.294, 19.114, 0.923)
  hose(
    b,
    [
      [-3.63, 0.133, 14.579],
      [-3.287, 0.161, 16.761],
      [-2.35, 0.043, 18.181],
      [-1.987, 0.046, 19.453],
      [-2.097, 0.045, 20.984],
      [-3.486, 0.162, 22.663],
    ],
    black,
    0.046,
  )
}
