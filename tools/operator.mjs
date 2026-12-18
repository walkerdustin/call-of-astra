// The hands and sleeves are fitted to the prop, including the inside of the
// curled fingers, so off-axis poses show a continuous silhouette.
import { T, K, H, TAU, mat, rubber, emit, xyz, geom, contour } from './lib.mjs'

const hide = mat(0x413f3a, 0.625, 0.053, K.textile, 0.396)
const palm = mat(0x242629, 0.798, 0.027, K.grip, 0.284)
const fabric = mat(0x48463d, 0.852, 0.046, K.textile, 0.39)
const ochre = mat(0x665437, 0.663, 0.03, K.textile, 0.42)
const thread = mat(0xb4a787, 0.799, 0.018, K.textile, 0.153)
const cuff = mat(0x232627, 0.723, 0.027, K.webbing, 0.33)
const cloth = mat(0x454a42, 0.84, 0.025, K.webbing, 0.374)
const knuckle = mat(0x363736, 0.55, 0.08, K.rubber, 0.348)
const rubberEdge = rubber(0x15181b)
const shell = mat(0x42494e, 0.39, 0.57, K.steel, 0.7)
const watch = mat(0x24292d, 0.301, 0.47, K.steel, 0.65)
const hot = mat(0xe9601a, 0.61, 0.112, K.webbing, 0.398)
export { sweep, seam, hide, palm, fabric, ochre, thread, cuff, knuckle, rubberEdge, hot }

function sweep(b, m, points, steps = 22, n = 18, axis = [0, 0, 1], folds = 0) {
  const c = new T.CatmullRomCurve3(points.map(([x, y, z]) => new T.Vector3(x, y, z)))
  const radius = new T.CatmullRomCurve3(points.map((p, i) => new T.Vector3(p[3], p[4] ?? p[3], i)))
  const p = [],
    ix = [],
    uv = []
  const u = xyz(axis),
    v = new T.Vector3()
  for (let i = 0; i <= steps; i++) {
    const t = i / steps
    const center = c.getPoint(t),
      tangent = c.getTangent(t)
    const r = radius.getPoint(t)
    u.addScaledVector(tangent, -u.dot(tangent)).normalize()
    v.crossVectors(tangent, u).normalize()
    for (let j = 0; j < n; j++) {
      const angle = (TAU * j) / n
      const roll = Math.sin(angle * 3.06 + t * 6.05) * 0.321
      const ruffle =
        (0.022 * Math.cos(8 * angle + 10 * t) +
          0.014 * Math.sin(13 * angle - 5 * t) +
          0.041 * Math.sin(46 * t + 2.6 * roll + Math.sin(angle * 2.7) * 1.84) +
          0.019 * Math.sin(74 * t + 4.1 * angle)) *
        folds
      const pos = center
        .clone()
        .addScaledVector(u, r.x * Math.cos(angle) * (1 + ruffle))
        .addScaledVector(v, r.y * Math.sin(angle) * (1 + ruffle))
      p.push(pos.x, pos.y, pos.z)
      uv.push(0.5, 0.5)
      const a = i * n + j,
        f = i * n + ((j + 1) % n)
      if (i) ix.push(a - n, f - n, f, a - n, f, a)
    }
  }
  for (let j = 1; j < n - 1; j++) {
    const q = n * steps
    ix.push(0, j + 1, j, q, q + j, q + j + 1)
  }
  b.add(geom(p, ix, null, uv), m, [0, 0, 0])
  if (m === cloth)
    for (const j of [6, 12, 16, 30]) {
      const pts = []
      for (let i = 1; i < steps; i++) {
        const offset = (i * n + j) * 3
        pts.push(p.slice(offset, offset + 3))
      }
      b.curve(hide, pts, 1.926, steps * 2, 6)
      seam(b, pts, thread, 0.875, 50)
    }
}
function seam(b, points, m = thread, r = 0.394, stitches = 12) {
  const c = new T.CatmullRomCurve3(points.map(xyz))
  for (let j = 0; j < stitches; j++) {
    const a = j / stitches,
      t = (j + 0.651) / stitches
    b.rod(m, c.getPoint(a).toArray(), c.getPoint(t).toArray(), r, 5)
  }
}
function glove(b) {
  // Palm pad and reinforced web.
  sweep(
    b,
    hide,
    [
      [-109, -172, -187, 34, 32],
      [-93, -165, -211, 46, 34],
      [-66, -151, -247, 58, 39],
      [-43, -149, -267, 55, 33],
      [-21, -159, -279, 43, 20],
      [-7, -144, -287, 36, 13],
    ],
    32,
    28,
    [0, 0, 1],
    0.66,
  )
  sweep(
    b,
    fabric,
    [
      [-114, -166, -206, 36, 29],
      [-91, -146, -222, 41, 33],
      [-73, -136, -252, 54, 31],
      [-62, -127, -284, 37, 29],
      [-48, -129, -308, 16, 19],
    ],
    32,
    22,
    [0, 1, 0],
    0.539,
  )
  b.sphere(palm, [-23, -154, -264], [52, 19, 53], [0.08, 0.04, 0.11])
  // Four fingers curl into the far side of the housing.
  for (let i = 0; i < 4; i++) {
    const z = -309 + i * 24.5
    const shift = i < 3 ? 0 : 8
    const k = 1 - i * 0.038
    sweep(
      b,
      i % 2 ? hide : fabric,
      [
        [-54, -147, z + 6, 11.72 * k, 17.74 * k],
        [-32, -159, z, 13.13 * k, 15.18 * k],
        [3, -162, z - 1, 13.09 * k, 15.32 * k],
        [38, -155, z, 13.79 * k, 14.479 * k],
        [56, -132 + shift, z, 12.611 * k, 14.364 * k],
        [59, -114 + shift, z - 2, 12.267 * k, 13.25 * k],
        [53, -96 + shift, z - 4, 9.318 * k, 11.27 * k],
        [49, -91 + shift, z - 4, 3.54, 4],
      ],
      32,
      16,
      [0, 0, 1],
      0.269,
    )
    b.sphere(knuckle, [22, -171, z], [21, 6, 9.62], [0.095, -0.031, 0.109])
    b.box(palm, [68.61, -126 + shift, z - 1], [4.811, 24.052, 20.23], 2.326, [0, 0, 0.112])
    for (let j = 0; j < 3; j++)
      b.box(rubberEdge, [68.26, -119 - j * 4 + shift, z - 1], [5, 1.884, 17.314], 0.863, [0, 0, 0.104])
    seam(
      b,
      [
        [-3, -175, z + 9],
        [24, -174, z + 10],
        [46, -165, z + 10],
        [63, -137, z + 10],
      ],
      thread,
      0.35,
      11,
    )
  }
  // Opposable thumb. The top has a layered rubber protector and gussets.
  sweep(
    b,
    ochre,
    [
      [-87, -144, -210, 21, 24],
      [-86, -116, -227, 22.43, 23.784],
      [-76, -93, -253, 18.3, 22.37],
      [-70, -81, -277, 16.908, 17.434],
      [-67, -76, -299, 16.577, 16.668],
      [-62, -76, -317, 12.748, 14.649],
      [-56.7, -78, -328, 6.51, 7.414],
      [-54, -78, -330, 1.36, 2.1],
    ],
    32,
    24,
    [1, 0, 0],
    0.284,
  )
  sweep(
    b,
    palm,
    [
      [-70, -104, -246, 12, 16],
      [-65, -91, -266, 14, 17],
      [-60, -83, -293, 16, 15],
      [-52, -82, -319, 10, 12],
      [-53, -78, -329, 4, 5],
    ],
    24,
    18,
    [1, 0, 0],
    0.216,
  )
  sweep(
    b,
    knuckle,
    [
      [-80, -81, -260, 7, 9],
      [-78, -71, -279, 11, 11],
      [-73, -66, -299, 10, 9],
      [-68, -67, -317, 7, 8],
      [-62, -69, -326, 3, 3],
    ],
    21,
    16,
    [1, 0, 0],
    0.166,
  )
  for (let j = 0; j < 4; j++)
    b.box(
      rubberEdge,
      [-73.81 + j * 1.25, -58.56 - j * 0.34, -287.77 - j * 6.61],
      [15.31, 4.956, 4.138],
      1.871,
      [0.134, -0.177, 0.524],
    )
  b.curve(
    palm,
    [
      [-108, -161, -197],
      [-108, -112, -221],
      [-94, -99, -246],
      [-89, -85, -274],
      [-82, -78, -303],
      [-73, -74, -319],
    ],
    1.836,
    32,
  )
  seam(
    b,
    [
      [-107, -159, -198],
      [-108, -117, -224],
      [-93, -97, -251],
      [-87, -87, -278],
      [-81, -81, -302],
      [-71, -76, -321],
    ],
    thread,
    0.604,
    24,
  )
  for (let j = 0; j < 4; j++) {
    b.box(
      hide,
      [-96 + j * 0.909, -105 - j * 3.164, -237 - j * 5.774],
      [18.89, 6.419, 4.994],
      1.877,
      [0.407, -0.18, 0.817],
    )
  }
  sweep(
    b,
    hide,
    [
      [-86, -129, -207, 13, 16],
      [-84, -109, -216, 17, 14],
      [-77, -96, -233, 15, 12],
      [-72, -83, -249, 10, 8],
      [-70, -82, -255, 5, 4],
    ],
    24,
    18,
    [1, 0, 0],
    0.384,
  )
  b.at([-87.5, -108, -206.93], [-0.809, 0.236, -0.17], () => {
    b.box(palm, [0, 0, 1.713], [34.42, 37.83, 6.828], 2.826, undefined, 5)
    for (let j = 0; j < 4; j++)
      b.box(
        j === 0 ? hot : knuckle,
        [0, -12 + j * 8, 6.531],
        [30.13 - j * 2.169, 5.441, 3.985],
        1.774,
        [0, 0, 0.079],
      )
    seam(
      b,
      [
        [-16, -12, 4],
        [-14, 4, 4],
        [-13, 14, 4],
      ],
      thread,
      0.664,
      6,
    )
  })
  b.at([-105, -142, -225], [-0.469, -0.881, 0.033], () => {
    b.box(palm, [0, 0, 0], [61, 54, 15.659], 6.104, undefined, 10, 2)
    b.box(hide, [0, 0, 7.006], [54, 48, 9.6], 4.64)
    for (let j = 0; j < 3; j++)
      b.box(knuckle, [0, 13 - j * 13, 11.586], [47.17 - 3 * j, 11.73, 7.336], 3.539, [0, 0, 0.073])
    b.box(hot, [-4, -13, 15.237], [19.25, 4.11, 1.67], 0.712)
    seam(
      b,
      [
        [-26, -17, 9],
        [-26, 13, 9],
        [-16, 22, 9],
        [17, 22, 9],
      ],
      thread,
      0.489,
      13,
    )
  })
  for (let i = 0; i < 4; i++) {
    b.sphere(knuckle, [-77 + i * 5, -129 - i * 4, -242 - i * 19], [21.4, 17.43, 13.64], [0.03, 0.389, -0.05])
  }
}

export function wrist(b, origin = [-101, -171, -198], target = [-377, -272, 73], instrument = true) {
  const end = xyz(origin),
    elbow = xyz(target)
  const dir = elbow.clone().sub(end).normalize()
  const rot = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 0, 1), dir)
  b.at(end.toArray(), rot, () => {
    sweep(
      b,
      cuff,
      [
        [0, 0, -12, 39, 42],
        [0, 0, 16, 41, 42],
        [0, 1, 74, 46, 43],
        [0, 0, 126, 56, 52],
      ],
      24,
      32,
      [1, 0, 0],
      0.79,
    )
    sweep(
      b,
      cloth,
      [
        [0, -5, 51, 48, 46],
        [1, -4, 63, 59, 53],
        [0, -4, 76, 62, 54],
        [-5, 0, 109, 66, 63],
        [1, -8, 171, 75, 64],
        [4, -9, 227, 71, 68],
        [0, -4, 292, 78, 72],
        [0, 0, 415, 69, 67],
      ],
      64,
      48,
      [1, 0, 0],
      1.42,
    )
    sweep(
      b,
      hide,
      [
        [0, 0, 61, 51, 49],
        [0, 0, 72, 57, 51],
        [0, 0, 85, 58, 51],
        [0, 0, 96, 55, 53],
      ],
      18,
      32,
      [1, 0, 0],
      0.73,
    )
    for (const z of [-2, 10, 20, 43, 55, 63])
      b.torus(z === 20 ? hot : palm, [0, 0, z], 42.511 + z * 0.051, 3.594, undefined, 36)
    b.tube(cuff, [0, 0, 32], 46.197, 33, [H, 0, 0], 48, 47.671)
    for (let i = 0; i < 36; i++)
      b.at([0, 0, 32], [0, 0, (i * TAU) / 36], () => {
        b.box(knuckle, [0, 46.47, 0], [4.71, 4.267, 27.56], 0.813)
        if (i % 2 === 0) b.box(fabric, [0, 46.18, 13.14], [4.563, 4.277, 2.717], 0.94)
      })
    for (let i = 0; i < 2; i++) b.torus(hide, [0, 0, 87 + i * 21], 57.53 + i * 4.227, 4.165, undefined, 40, 8)
    // Small field telemetry module on top of the wrist.
    if (instrument)
      b.at([0, 45, 33], [-H, 0, 0.06], () => {
        b.prism(watch, [0, 0, 0], contour(67, 49, 7), 16, 2.12)
        b.prism(shell, [0, 0, 8], contour(62, 43, 6), 4, 1.19)
        b.prism(rubberEdge, [0, 0, 11], contour(48, 36, 4), 2, 0.584)
        b.plane(mat(0xffffff, 0.2, 0.1, K.telemetry, 0), [0, 0, 12.154], [43, 31.43])
        b.box(emit(0xfe630f, 2), [-27, 0, 10.48], [2.671, 15, 1.592], 0.593)
        for (const s of [-1, 1])
          for (const t of [-1, 1]) b.tube(cuff, [26.42 * s, 14.81 * t, 10.721], 2.449, 1.211, [H, 0, 0], 7)
      })
    b.at([0, 0, 0], [0, 0, 1.343], () => {
      b.box(fabric, [0, 54.182, 147], [71.213, 24, 94.913], 11.34)
      b.box(palm, [0, 65.232, 147], [66.111, 14, 84.112], 6.53)
      b.label('symbol', [0, 72.421, 147], [54.2, 45.46], [-H, 0, 0], 0.34, 0, 0xded5bb)
    })
  })
}

function right(b) {
  sweep(
    b,
    cloth,
    [
      [312, -307, 345, 74, 66],
      [210, -254, 262, 69, 63],
      [131, -212, 184, 57, 51],
      [65, -204, 125, 49, 44],
    ],
    39,
    29,
    [0, 1, 0],
    1.463,
  )
  sweep(
    b,
    cuff,
    [
      [125, -209, 174, 48, 43],
      [88, -208, 142, 54, 42],
      [61, -208, 103, 42, 37],
      [50, -207, 67, 41, 39],
    ],
    23,
    21,
    [0, 1, 0],
    0.62,
  )
  b.sphere(hide, [42, -211, 73], [34, 58, 57], [0.21, 0.161, 0.218])
  b.sphere(knuckle, [59, -205, 71], [28, 49, 34], [0.191, 0.238, 0.137])
  for (let i = 0; i < 3; i++) {
    const y = -206 - i * 24
    const fit = 1 - i * 0.045
    sweep(
      b,
      i % 2 ? hide : ochre,
      [
        [55, y, 69, 15],
        [41, y, 42, 15],
        [16, y, 24, 14],
        [-14, y, 28, 13],
        [-30, y, 41, 13 * fit],
        [-32, y, 66, 12 * fit],
        [-27, y, 78, 7],
      ],
      26,
      16,
      [0, 1, 0],
      0.45,
    )
    b.sphere(palm, [-36.4 + i * 0.5, y, 52], [9.36, 9.81 * fit, 16.98], [0.11, 0.041, 0.062])
    for (let j = 0; j < 3; j++)
      b.box(
        knuckle,
        [-45.41 + i * 0.45, y, 47 + j * 4.82],
        [1.614, 12.812 * fit, 2.528],
        0.776,
        [0.04, 0.082, 0.043],
      )
  }
  sweep(
    b,
    fabric,
    [
      [54, -186, 71, 16],
      [43, -175, 27, 15],
      [29, -179, -12, 13],
      [15, -183, -27, 12],
      [-3, -183, -23, 10],
      [-13, -184, -17, 5],
    ],
    24,
    16,
    [0, 1, 0],
    0.43,
  )
  sweep(
    b,
    ochre,
    [
      [45, -183, 115, 23],
      [6, -169, 124, 23],
      [-22, -164, 108, 20],
      [-40, -162, 87, 16.45],
      [-42, -155, 66, 13.3],
      [-35, -155, 54, 6],
    ],
    28,
    19,
    [0, 1, 0],
    0.452,
  )
  sweep(
    b,
    hide,
    [
      [-4, -171, 133, 4],
      [-28, -167, 116, 14, 9],
      [-46, -162, 96, 13, 9],
      [-50, -161, 79, 10, 7],
      [-46, -157, 69, 4],
    ],
    24,
    16,
    [0, 1, 0],
    0.33,
  )
  b.curve(
    thread,
    [
      [-27, -179, 115],
      [-44, -175, 102],
      [-53, -170, 89],
      [-54, -167, 77],
      [-51, -163, 68],
    ],
    0.62,
    14,
    5,
  )
  b.at([-53.4, -161, 92], [0.035, 0.432, 0.06], () => {
    b.box(palm, [0, 0, 0], [6.563, 17.274, 23.471], 2.96, undefined, 5, 2)
    for (let i = 0; i < 3; i++)
      b.box(knuckle, [-3.29, 0.17, -5.24 + i * 5.38], [1.756, 12.27, 3.567], 0.79, [0.204, 0, 0])
  })
}
export function operator(b) {
  b.node('wrist', [-101, -171, -198])
  b.node('elbow', [-377, -272, 73])
  b.piece('support', () => glove(b))
  b.piece('sleeve', () => wrist(b))
  b.piece('primary', () => right(b))
}
