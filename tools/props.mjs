import {
  K,
  H,
  TAU,
  PI,
  mat,
  paint,
  cast,
  emit,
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

const rand = dice(408)
const tire = rubber(0x1d2121)
const brass = mat(0xe4ac52, 0.35, 0.64)
export const red = paint(0xbf3520)
export const ivory = paint(0xbbbeb9)
export const blue = paint(0x3e5e6f)
export const iron = paint(0x39464e)
export const graphite = paint(0x252f35)
export const mint = emit(0xc9f7ff, 4.6),
  amb = emit(0xff5115, 5)
export const frost = mat(0xe6eced, 0.9, 0, K.concrete, 0.24)

export function pipe(b, base, len, r, metal = steel, rot, segments = 12) {
  b.at(base, rot, () => {
    b.tube(metal, [0, 0, 0], r, len, undefined, segments)
    const n = Math.max(Math.floor(len / 3), 1)
    for (let i = 0; i <= n; i++) {
      const y = (i / n - 0.5) * (len - 0.1)
      b.tube(black, [0, y, 0], r * 1.16, 0.104, undefined, segments)
      b.tube(zinc, [0, y, 0], r * 1.19, 0.067, undefined, segments)
    }
  })
}
export function bumper(b, x, z, h = 0.96) {
  b.tube(iron, [x, 0.036, z], 0.18, 0.072, undefined, 8)
  b.tube(yellow, [x, h / 2, z], 0.09, h, undefined, 12)
  for (const p of [0.05, 0.54, 0.79]) b.tube(black, [x, h * p, z], 0.093, 0.125, undefined, 12)
  b.tube(white, [x, h - 0.056, z], 0.092, 0.036, undefined, 12)
  b.tube(black, [x, h + 0.01, z], 0.087, 0.025, undefined, 12, 0.072)
}
export function rail(b, x, y, z, width, color = yellow, height = 1.12, parts = Math.ceil(width / 1.6)) {
  const post = paint(0x626e74)
  for (let i = 0; i <= parts; i++) {
    const u = x - width / 2 + (i * width) / parts
    b.box(post, [u, y + height / 2, z], [0.049, height, 0.056])
    b.box(iron, [u, y + 0.1, z], [0.08, 0.22, 0.076])
    b.box(steel, [u, y + 0.024, z], [0.17, 0.048, 0.17])
  }
  b.box(post, [x, y + 0.078, z], [width, 0.135, 0.039])
  for (const s of [0.46, 0.73])
    b.rod(
      s > 0.5 ? post : steel,
      [x - width / 2, y + height * s, z],
      [x + width / 2, y + height * s, z],
      0.017,
      7,
    )
  b.rod(color, [x - width / 2 - 0.035, y + height, z], [x + width / 2 + 0.035, y + height, z], 0.036, 10)
}
export function fluorescent(b, pos, w = 1.6, rot = [0, 0, 0], warm = false, power = 2, beam = true) {
  b.at(pos, rot, () => {
    b.box(black, [0, 0, -0.074], [w + 0.17, 0.197, 0.16], 0.016)
    b.box(steel, [0, 0, 0.009], [w + 0.011, 0.124, 0.026])
    b.box(warm ? emit(0xffc089, 4.6) : mint, [0, 0, 0.034], [w, 0.08, 0.033])
    for (const s of [-1, 1]) b.box(iron, [s * (w * 0.5 - 0.024), 0, 0.041], [0.06, 0.165, 0.075])
    if (beam) b.light([0, -0.16, 0.35], warm ? 0xffb875 : 0xb1e5ff, power, 4.8, Math.min(0.6, w * 0.34))
  })
}
export function container(b, base, w = 1.42, h = 0.83, d = 0.93, m = blue, yaw = 0, collides = true) {
  const x = w / 2,
    y = h / 2,
    z = d / 2
  b.at(base, [0, yaw, 0], () => {
    if (collides) b.solid([0, y, 0], w, h, d)
    b.slab(shade(m, 0.77), [0, y, 0], [w - 0.077, h - 0.064, d - 0.092], 0.047, undefined, 0.31)
    b.box(gap, [0, h - 0.172, 0], [w - 0.054, 0.041, d - 0.054], 0.014)
    b.box(m, [0, h - 0.092, 0], [w - 0.029, 0.135, d - 0.029], 0.022)
    b.slab(m, [0, h - 0.016, 0], [w - 0.24, 0.034, d - 0.2], 0.013)
    const count = Math.floor(w / 0.33)
    for (let i = 0; i < count; i++) {
      const xx = -x + 0.26 + ((w - 0.52) * i) / Math.max(1, count - 1)
      b.box(shade(m, 0.89), [xx, h + 0.007, 0], [0.083, 0.022, d - 0.29], 0.01)
    }
    for (const s of [-1, 1]) {
      b.box(black, [s * (x - 0.113), 0.04, 0], [0.2, 0.08, d - 0.106], 0.021)
      b.box(steel, [s * (x - 0.046), h - 0.042, 0], [0.071, 0.058, d - 0.065], 0.015)
      b.box(shade(m, 1.16), [0, y - 0.06, s * (z - 0.033)], [w - 0.132, h - 0.29, 0.046], 0.02)
      for (const f of [-1, 1]) {
        const a = s * (x - 0.075),
          c = f * (z - 0.075)
        b.box(m, [a, y, c], [0.158, h - 0.018, 0.153], 0.024)
        b.box(black, [a, 0.082, c], [0.177, 0.135, 0.171], 0.016)
        b.box(black, [a, h - 0.088, c], [0.177, 0.195, 0.178], 0.02)
        b.tube(zinc, [a, h - 0.115, f * (z + 0.014)], 0.026, 0.009, [H, 0, 0], 8)
        b.box(steel, [a, h - 0.043, f * (z + 0.016)], [0.083, 0.023, 0.011])
        const xx = s * (x - 0.201)
        b.box(iron, [xx, h - 0.19, f * (z - 0.002)], [0.112, 0.233, 0.057], 0.014)
        b.box(zinc, [xx, h - 0.191, f * (z + 0.025)], [0.082, 0.141, 0.029], 0.009)
        b.box(black, [xx, h - 0.205, f * (z + 0.041)], [0.071, 0.05, 0.01])
        b.box(steel, [xx, h - 0.245, f * (z + 0.044)], [0.076, 0.016, 0.018])
      }
      b.box(gap, [s * (x - 0.027), y - 0.034, 0], [0.055, h * 0.445, d * 0.46], 0.017)
      b.box(iron, [s * (x - 0.012), y + 0.034, 0], [0.069, 0.093, d * 0.36], 0.021)
      for (const t of [-1, 1]) b.box(m, [s * (x - 0.027), y, t * (z - 0.213)], [0.053, h - 0.164, 0.098], 0.017)
      b.at([0, y - 0.055, s * z], [0, s < 0 ? PI : 0, 0], () => {
        b.box(shade(m, 0.76), [0, 0, 0], [w - 0.49, h - 0.393, 0.035], 0.015)
        b.box(black, [0, 0.034, 0.023], [w * 0.42, 0.067, 0.026], 0.013)
        b.box(steel, [0, 0.02, 0.038], [w * 0.31, 0.029, 0.026], 0.007)
        if (w > 1.08) b.label('case', [-w * 0.138, -0.103, 0.021], [0.277, 0.112], undefined, 0.57)
        b.label('stripe', [w * 0.21, h * 0.37, 0.01], [0.229, 0.045], undefined, 0.44, 0, 0xffbb27)
        if (w > 1.6) b.label('rack', [0.29, -0.111, 0.022], [0.28, 0.101], undefined, 0.63)
        for (const t of [-1, 1]) b.tube(black, [t * (x - 0.27), -0.1, 0.02], 0.023, 0.01, [H, 0, 0], 6)
      })
    }
  })
}
export function hauler(b, x, z, yaw = 0, body = iron) {
  b.at([x, 0, z], [0, yaw, 0], () => {
    const w = 2.04,
      h = 1.69,
      d = 1.51
    b.solid([0, h / 2, 0], w, h, d)
    b.slab(body, [0, 0.85, 0], [w - 0.04, h - 0.14, d - 0.036], 0.04)
    for (const s of [-1, 1]) {
      for (const y of [0.091, 1.62]) {
        b.box(shade(body, 0.73), [0, y, (s * d) / 2], [w, 0.175, 0.094], 0.013)
        b.box(shade(body, 0.73), [(s * w) / 2, y, 0], [0.094, 0.175, d + 0.008], 0.013)
      }
      b.at([0, 0, (s * d) / 2], [0, s < 0 ? PI : 0, 0], () => {
        for (let i = -5; i <= 5; i++) {
          b.box(shade(body, 0.85 + rand() * 0.16), [i * 0.157, 0.858, 0], [0.103, 1.39, 0.075], 0.017)
        }
        b.box(shade(body, 1.1), [0, 0.93, 0.041], [1.466, 0.45, 0.041])
        b.label('rack', [0, 0.93, 0.065], [1.008, 0.335], undefined, 0.65)
        b.label('warning', [0.54, 0.425, 0.046], [0.218, 0.16])
      })
      for (let i = -3; i <= 3; i++)
        b.box(shade(body, 0.88), [(s * w) / 2, 0.84, i * 0.189], [0.079, 1.386, 0.113], 0.012)
      for (const t of [-1, 1]) {
        b.box(shade(body, 0.67), [(s * w) / 2, 0.85, (t * d) / 2], [0.163, h, 0.143], 0.014)
        for (const y of [0.111, h - 0.086])
          b.box(steel, [(s * w) / 2, y, (t * d) / 2], [0.195, 0.191, 0.167], 0.013)
        b.box(orange, [s * (w / 2 - 0.158), 0.83, t * (d / 2 + 0.049)], [0.069, 1.416, 0.033])
        b.box(black, [s * (w / 2 - 0.158), 1.142, t * (d / 2 + 0.069)], [0.118, 0.22, 0.052])
        b.box(zinc, [s * (w / 2 - 0.158), 1.132, t * (d / 2 + 0.094)], [0.06, 0.143, 0.03])
      }
    }
  })
}
export function barricade(b, pos, len = 3.38, yaw = 0, m = orange) {
  b.at(pos, [0, yaw, 0], () => {
    b.solid([0, 0.508, 0], len, 1.016, 0.724)
    const concrete = cast(0x9ca1a1)
    b.slab(concrete, [0, 0.13, 0], [len, 0.234, 0.79], 0.033)
    b.prism(
      concrete,
      [0, 0, 0],
      [
        [-0.367, 0.21],
        [-0.182, 0.67],
        [-0.182, 1.03],
        [0.182, 1.03],
        [0.182, 0.67],
        [0.367, 0.21],
      ],
      len - 0.054,
      0.019,
      [0, H, 0],
    )
    for (const t of [-1, 1]) {
      b.at([0, 0, 0], [0, t > 0 ? 0 : PI, 0], () => {
        b.slab(m, [0, 0.852, 0.203], [len - 0.032, 0.326, 0.032], 0.006)
        b.label('hazard', [0, 0.853, 0.221], [len - 0.128, 0.209], undefined, 0.83, 0, 0x231e1b)
        b.label('run', [0, 0.463, 0.296], [1, 0.151], [-0.379, 0, 0], 0.85, 0, 0x343537)
        for (const s of [-1, 1]) {
          b.box(black, [s * (len / 2 - 0.16), 0.866, 0.229], [0.14, 0.28, 0.033])
          b.box(emit(0xff530f, 1.7), [s * (len / 2 - 0.16), 0.86, 0.249], [0.074, 0.167, 0.012])
          b.box(gap, [s * 0.72, 0.087, 0.397], [0.311, 0.152, 0.009])
        }
      })
    }
  })
}
export function canister(b, x, z, m = red) {
  b.tube(black, [x, 0.06, z], 0.325, 0.12, undefined, 24)
  b.tube(m, [x, 0.552, z], 0.312, 1.014, undefined, 24)
  for (const y of [0.124, 0.444, 0.856, 1.054])
    b.tube(y > 0.9 ? black : shade(m, 0.82), [x, y, z], 0.325, 0.042, undefined, 24)
  b.tube(white, [x, 0.739, z], 0.314, 0.154, undefined, 24)
  b.tube(steel, [x - 0.118, 1.078, z], 0.07, 0.043, undefined, 16)
  b.tube(black, [x - 0.118, 1.104, z], 0.048, 0.013, undefined, 8)
  b.solid([x, 0.54, z], 0.626, 1.08, 0.626)
}
export function cone(b, x, z, s = 1) {
  b.at(
    [x, 0, z],
    [0, rand() * TAU, 0],
    () => {
      b.box(tire, [0, 0.034, 0], [0.42, 0.061, 0.42], 0.024)
      b.tube(orange, [0, 0.364, 0], 0.159, 0.61, undefined, 18, 0.036)
      for (const y of [0.31, 0.482]) {
        const r = 0.159 - (y - 0.059) * 0.202 + 0.012
        b.tube(white, [0, y, 0], r, 0.089, undefined, 18, r - 0.018)
      }
      b.tube(gap, [0, 0.672, 0], 0.026, 0.005)
    },
    [s, s, s],
  )
}
export function hose(b, points, m = gap, r = 0.037) {
  b.curve(m, points, r, points.length * 5, 8)
  for (const p of [points[0], points.at(-1)]) b.sphere(black, p, r * 1.16, undefined, 8, 5)
}
export function vent(b, x, y, z, size = 1.0, rot) {
  b.at(
    [x, y, z],
    rot,
    () => {
      b.tube(iron, [0, 0, 0], 1.044, 0.13, [H, 0, 0], 36)
      b.tube(gap, [0, 0, 0.068], 0.968, 0.017, [H, 0, 0], 36)
      b.torus(steel, [0, 0, 0.077], 0.974, 0.043, undefined, 40)
      const fan = 'fan' + b.parts.size
      b.node(fan, [0, 0, 0.111])
      b.node(fan + 'Axis', [0, 0, 1.111])
      b.piece(fan, () => {
        for (let i = 0; i < 10; i++)
          b.at([0, 0, 0.111], [0, 0, (TAU * i) / 10], () => {
            b.prism(
              shade(steel, 1.23),
              [0, 0, 0],
              [
                [-0.06, 0.125],
                [0.136, 0.16],
                [0.347, 0.814],
                [0.255, 0.892],
                [-0.021, 0.914],
                [-0.121, 0.72],
              ],
              0.033,
              0,
              [0, 0.14, 0],
            )
            b.box(
              i % 3 === 0 ? yellow : zinc,
              [0.081, 0.811, 0.02],
              [0.266, 0.034, 0.008],
              0,
              [0, 0.14, -0.045],
            )
          })
      })
      for (let i = 0; i < 5; i++) {
        const a = (i * PI) / 5
        b.rod(
          black,
          [-0.983 * Math.cos(a), -0.983 * Math.sin(a), 0.189],
          [0.983 * Math.cos(a), 0.983 * Math.sin(a), 0.189],
          0.024,
          6,
        )
      }
      b.tube(black, [0, 0, 0.174], 0.226, 0.19, [H, 0, 0], 20, 0.201)
      b.tube(steel, [0, 0, 0.273], 0.132, 0.019, [H, 0, 0], 12)
      for (let i = 0; i < 4; i++) b.torus(iron, [0, 0, 0.207], 0.34 + i * 0.168, 0.013, undefined, 28, 5)
    },
    [size, size, size],
  )
}
export function terminal(b, pos, yaw = 0) {
  b.at(pos, [0, yaw, 0], () => {
    b.solid([0, 0.56, 0], 1.71, 1.12, 0.71)
    b.slab(iron, [0, 0.555, 0], [1.615, 1.052, 0.665], 0.048)
    b.box(black, [0, 0.163, 0], [1.662, 0.284, 0.696], 0.034)
    b.box(steel, [0, 1.08, 0], [1.79, 0.085, 0.775], 0.022)
    for (const s of [-1, 1]) {
      const x = s * 0.4
      b.box(black, [x, 1.367, -0.211], [0.112, 0.54, 0.079])
      b.box(black, [x, 1.604, -0.18], [0.79, 0.509, 0.097], 0.022, [-0.12, 0, 0])
      if (s > 0)
        b.plane(mat(0xffffff, 0.2, 0.1, K.telemetry, 0), [x, 1.61, -0.125], [0.73, 0.411], [-0.12, 0, 0])
      else b.label('terminal', [x, 1.61, -0.125], [0.73, 0.411], [-0.12, 0, 0], 0, 1.6)
      b.box(black, [x, 1.154, 0.159], [0.59, 0.055, 0.223], 0.016, [0.11, 0, 0])
      for (let j = 0; j < 3; j++)
        b.box(steel, [x, 1.183, 0.111 + j * 0.046], [0.499, 0.016, 0.029], 0, [0.11, 0, 0])
      b.box(graphite, [x, 0.68, 0.333], [0.634, 0.594, 0.031], 0.011)
      b.box(steel, [x, 0.903, 0.356], [0.213, 0.025, 0.05])
      for (let i = 0; i < 5; i++) b.box(gap, [x, 0.479 + i * 0.049, 0.35], [0.491, 0.019, 0.018])
      b.box(s > 0 ? amb : mint, [x + 0.235, 0.88, 0.36], [0.053, 0.015, 0.013])
    }
    b.light([0, 1.62, 0.21], 0x41ceff, 0.54, 1.7)
    b.label('battery', [-0.414, 0.819, 0.352], [0.23, 0.104])
  })
}
export function ladder(b, x, y, z, h) {
  for (const s of [-1, 1]) {
    b.box(yellow, [x + s * 0.398, y + h / 2, z], [0.062, h, 0.095])
    for (let i = 0.36; i < h; i += 1.38) b.box(iron, [x + s * 0.398, y + i, z - 0.15], [0.071, 0.14, 0.266])
  }
  for (let i = 0.317; i < h - 0.2; i += 0.337)
    b.rod(zinc, [x - 0.396, y + i, z], [x + 0.396, y + i, z], 0.026, 8)
}
export function gate(b, w, h, id = 'way', roll = false) {
  const x = w * 0.5
  b.slab(gap, [0, h * 0.5, 0.014], [w + 0.277, h + 0.09, 0.117], 0.02)
  const panels = roll ? Math.ceil(h / 0.18) : 6
  for (let i = 0; i < panels; i++) {
    const hh = (h - 0.141) / panels
    b.slab(
      i % 2 ? iron : shade(iron, 1.09),
      [0, 0.052 + hh * (i + 0.5), 0.103],
      [w, hh - 0.01, 0.109],
      0.01,
      undefined,
      0.39,
    )
    if (!roll)
      for (const s of [-1, 1])
        b.box(graphite, [s * x * 0.55, 0.061 + hh * (i + 0.5), 0.169], [x * 0.74, hh * 0.44, 0.027], 0.012)
  }
  if (!roll) {
    b.box(black, [0, h * 0.5, 0.161], [0.125, h, 0.138])
    for (const s of [-1, 1]) {
      b.box(steel, [s * 0.086, h * 0.5, 0.192], [0.042, h, 0.069])
      b.box(orange, [s * x * 0.68, h * 0.421, 0.187], [x * 0.63, 0.108, 0.029])
      b.box(black, [s * (x - 0.48), h * 0.63, 0.197], [0.47, 0.245, 0.065], 0.022)
      b.box(emit(0x7daeba, 0.4), [s * (x - 0.48), h * 0.63, 0.23], [0.386, 0.15, 0.016])
    }
    b.label('hazard', [0, 0.232, 0.235], [w - 0.347, 0.148], undefined, 0.69, 0, 0xe68c23)
  } else b.label('symbol', [0, h * 0.53, 0.163], [h * 0.47, h * 0.37], undefined, 0.79, 0, 0x9aaab0)
  for (const s of [-1, 1]) {
    b.slab(iron, [s * (x + 0.088), h * 0.5, 0.2], [0.284, h + 0.202, 0.388], 0.03)
    b.box(zinc, [s * (x - 0.014), h * 0.5, 0.38], [0.038, h, 0.093])
    b.box(yellow, [s * (x + 0.093), 0.54, 0.414], [0.207, 1.05, 0.058], 0.014)
    b.box(gap, [s * (x + 0.107), 1.65, 0.404], [0.169, 0.683, 0.084])
    b.box(amb, [s * (x + 0.107), 1.71, 0.451], [0.034, 0.444, 0.015])
    b.solid([s * x, h * 0.5, 0.166], 0.42, h, 0.48)
  }
  b.slab(black, [0, h + 0.179, 0.19], [w + 0.611, 0.376, 0.43], 0.021)
  if (id) b.label(id, [0, h + 0.184, 0.412], [Math.min(2.431, w * 0.92), 0.277], undefined, 0.22, 0.65)
  fluorescent(b, [0, h + 0.47, 0.416], w * 0.68, [0.71, 0, 0], false, 1.6)
}
export function corrugated(b, pos, w, h, m = graphite) {
  b.slab(m, pos, [w, h, 0.17], 0, undefined, 0.457)
  const n = Math.ceil(w / 0.207)
  for (let i = 0; i < n; i++)
    b.box(shade(m, 1.082), [pos[0] - w / 2 + ((i + 0.5) * w) / n, pos[1], pos[2] + 0.072], [0.053, h, 0.091])
}
export function winch(b, x, y, z) {
  b.at([x, y, z], undefined, () => {
    b.box(iron, [0, 0.04, 0], [1.25, 0.276, 1.15], 0.048)
    b.box(yellow, [0, -0.24, 0], [1.08, 0.379, 0.798], 0.033)
    b.label('hazard', [0, -0.24, 0.404], [0.954, 0.247], undefined, 0.34, 0, 0x141819)
    for (const s of [-1, 1]) {
      b.tube(black, [s * 0.385, -0.378, 0], 0.154, 0.859, [H, 0, 0], 12)
      for (const t of [-1, 1])
        b.rod(gap, [s * 0.397, -0.347, t * 0.154], [s * 0.142, -1.718, t * 0.092], 0.022, 6)
    }
    b.box(yellow, [0, -1.745, 0], [0.483, 0.471, 0.289], 0.069)
    b.label('hazard', [0, -1.744, 0.148], [0.397, 0.309], undefined, 0.4, 0, 0x19191b)
    b.rod(steel, [0, -1.95, 0], [0, -2.16, 0], 0.069)
    b.curve(
      brass,
      [
        [0, -2.109, 0],
        [0.166, -2.214, 0],
        [0.174, -2.445, 0],
        [0, -2.552, 0],
        [-0.184, -2.451, 0],
        [-0.211, -2.288, 0],
      ],
      0.056,
    )
  })
}
