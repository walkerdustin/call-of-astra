// Vesper autonomous target. Positive Z faces the viewer. Positions are millimeters.
import { readFileSync } from 'node:fs'
import { K, H, TAU, PI, Model, mat, paint, emit, rubber, contour, dice } from './lib.mjs'

const b = new Model('vesper', { step: 33 })
b.atlas = JSON.parse(readFileSync('.work/atlas.json'))
const rand = dice(1791)
const iron = mat(0x454e5a, 0.36, 0.78, K.steel, 0.76)
const alu = mat(0x949c9b, 0.316, 0.85, K.steel, 0.72)
const smoke = mat(0x252a32, 0.386, 0.593, K.steel, 0.516)
const carbon = mat(0x282e36, 0.47, 0.497, K.carbon, 0.319)
const basalt = mat(0x12161a, 0.409, 0.627, K.steel, 0.48)
const gap = rubber(0x0b0e11)
const copper = mat(0xba6a31, 0.309, 0.733, K.steel, 0.773)
const ice = mat(0xd0cdc1, 0.482, 0.313, K.ceramic, 0.796)
const fog = mat(0x869296, 0.412, 0.544, K.ceramic, 0.684)
const ember = paint(0xe34010, 0.55)
const red = mat(0xd12611, 0.345, 0.574, K.steel, 0.528)
const grid = mat(0x333941, 0.51, 0.34, K.perforated, 0.34)
const chrome = mat(0xc0cbd1, 0.19, 0.919, K.steel, 0.292)
const glass = mat(0x1b2533, 0.15, 0.336, K.steel, 0.094)
const light = emit(0xff2005, 4.6),
  pin = emit(0xff5418, 6.65),
  cool = emit(0x70e2ff, 4.581)
const front = [H, 0, 0]

function circle(m, pos, r, d, seg = 48, top = r, open = false) {
  b.tube(m, pos, r, d, front, seg, top, open)
}
function arc(m, pos, r, t, a0, angle) {
  b.torus(m, pos, r, t, [0, 0, a0], Math.max(3, Math.floor(angle * 9.58)), 7, angle)
}
function band(m, z, r, d, h = 4, f = 0, l = TAU, n = 48) {
  const shape = []
  for (let i = 0; i <= n; i++) shape.push([Math.cos(f + (l * i) / n) * r, Math.sin(f + (l * i) / n) * r])
  for (let i = n; i >= 0; i--)
    shape.push([Math.cos(f + (l * i) / n) * (r - d), Math.sin(f + (l * i) / n) * (r - d)])
  b.prism(m, [0, 0, z], shape, h, 0.37)
}
function screw(pos, r = 8, rot) {
  b.at(pos, rot, () => {
    circle(gap, [0, 0, 0], r * 1.14, 1.66, 12)
    circle(alu, [0, 0, 1.29], r, 2.273, 12, r * 0.839)
    circle(smoke, [0, 0, 2.46], r * 0.574, 0.305, 6)
    b.box(gap, [0, 0, 2.976], [r * 1.278, r * 0.19, 0.865], 0, [0, 0, rand() * TAU])
  })
}
function eye() {
  b.node('eye', [0, 0, 341])
  // Gimballed camera lens, dark glass dome, coated rings and an illuminated pupil.
  circle(basalt, [0, 0, 201], 214, 96, 60, 205)
  circle(iron, [0, 0, 251], 174, 7, 64, 166)
  circle(gap, [0, 0, 258], 161, 12, 64)
  for (const [z, r, w, c] of [
    [266, 155, 5, alu],
    [268, 141, 6, red],
    [269, 131, 3, copper],
    [271, 126, 3, light],
    [275, 117, 6, iron],
    [276, 109, 3, chrome],
  ]) {
    b.torus(c, [0, 0, z], r, w, undefined, 72, 8)
  }
  for (let i = 0; i < 36; i++) {
    b.at([0, 0, 0], [0, 0, (i * TAU) / 36], () => {
      b.box(i % 3 ? smoke : alu, [0, 143, 269], [12.511, 19.176, 13.43], 1.548, [0.13, 0, 0.098])
    })
  }
  b.sphere(glass, [0, 0, 255], [109, 109, 41], undefined, 52, 22)
  b.piece('core', () => b.plane(mat(0x7d0201, 0.233, 0.3, K.lens, 0.26), [0, 0, 299], [216, 216]))
  b.piece('focus', () => {
    for (let i = 0; i < 8; i++) {
      const a = (i * TAU) / 8
      arc(i % 2 ? red : light, [0, 0, 300], 104, 3.8, a + 0.03, 0.725)
      arc(alu, [0, 0, 296], 111, 2.4, a + 0.18, 0.535)
    }
  })
  // Iris shutter leaves sit behind the outer bezel. A single leaf is duplicated
  // around the optical axis by the animation rig.
  b.piece('blade', () => {
    b.at([130, 0, 0], undefined, () => {
      const pts = [
        [0, 0],
        [126, -51],
        [151, -27],
        [155, 39],
        [135, 66],
        [21, 12],
      ]
      b.prism(smoke, [0, 0, 305], pts, 5, 1.111)
      b.prism(
        iron,
        [0, 0, 308],
        [
          [11, 1],
          [124, -44],
          [141, -22],
          [142, 40],
          [129, 57],
        ],
        2,
        0.612,
      )
      b.box(alu, [71, -18, 309.336], [120, 2.653, 1.554], 0.341, [0, 0, -0.339])
      b.box(ember, [78, 15, 309.339], [22, 3.051, 1.648], 0.336, [0, 0, 0.243])
      screw([117, 23, 309.554], 4.77)
    })
  })
  b.torus(basalt, [0, 0, 314], 173, 25, undefined, 80, 10)
  b.torus(copper, [0, 0, 331], 164, 6.729, undefined, 68, 9)
  b.torus(red, [0, 0, 320], 150, 5.6, undefined, 72, 8)
  b.torus(iron, [0, 0, 312], 199, 10.3, undefined, 68, 9)
  for (let i = 0; i < 6; i++) {
    const a = (TAU * i) / 6
    band(i % 3 ? smoke : fog, 318, 208, 34, 26, a + 0.041, TAU / 6 - 0.082, 10)
    band(red, 332, 200, 7, 2.3, a + 0.087, TAU / 6 - 0.179, 10)
    arc(light, [0, 0, 337], 171, 3.51, a + 0.088, TAU / 6 - 0.176)
    arc(chrome, [0, 0, 338], 153, 1.86, a + 0.121, TAU / 6 - 0.244)
    b.at([0, 0, 0], [0, 0, a], () => {
      screw([0, 188.4, 331.647], 7.28)
      for (let j = 0; j < 4; j++)
        b.at([0, 0, 0], [0, 0, j * 0.049 + 0.127], () => {
          b.box(j === 0 ? alu : basalt, [0, 185, 332.547], [4.118, j === 0 ? 15.663 : 10.331, 2.12], 0.624)
        })
    })
  }
  // Armor above and below the sensor, separated by a recessed intake.
  for (const t of [-1, 1]) {
    b.at([0, 0, 0], [0, 0, t < 0 ? PI : 0], () => {
      band(basalt, 285, 267, 59, 48, 0.525, 2.092, 22)
      band(ice, 300, 267, 55, 33, 0.595, 1.961, 22)
      band(ember, 318, 246, 27, 6, 1.276, 0.578, 8)
      for (const f of [-1, 1]) {
        b.at([0, 0, 0], [0, 0, f * 0.688], () => {
          screw([0, 238, 317], 8.409)
          b.box(iron, [0, 258.57, 315.81], [44.91, 8.675, 7.926], 1.13)
          b.box(basalt, [0, 221.83, 318.61], [62.627, 6.245, 4.931], 1.721)
        })
      }
    })
  }
  b.label('stripe', [0, 232.3, 321.49], [94.44, 15.92], undefined, 0.362, 0, 0x211c1a)
  b.label('small', [0, -232.4, 321.576], [91.32, 20.78], undefined, 0.341, 0, 0x191b1d)
}
function body() {
  b.loft(
    smoke,
    [
      [-408, 202, 182, 32, 0, -32],
      [-382, 355, 253, 47, 0, -18],
      [-231, 513, 411, 83],
      [-124, 590, 464, 117],
      [62, 593, 492, 136],
      [167, 569, 474, 112],
      [254, 488, 424, 113],
      [268, 396, 406, 105],
    ],
    undefined,
    undefined,
    4,
  )
  b.loft(
    ice,
    [
      [-328, 314, 178, 42, 0, 92],
      [-203, 393, 180, 51, 0, 139],
      [-86, 407, 172, 46, 0, 175],
      [95, 414, 155, 46, 0, 185],
      [247, 341, 105, 24, 0, 193],
    ],
    undefined,
    undefined,
    3,
  )
  b.loft(
    iron,
    [
      [-384, 213, 65, 21, 0, 141],
      [-227, 294, 57, 15, 0, 211],
      [-74, 277, 49, 11, 0, 252],
      [145, 244, 18, 8, 0, 261],
    ],
    undefined,
    undefined,
    2,
  )
  b.label('symbol', [0, 273.3, 47], [135, 109], [-H - 0.022, 0, 0], 0.356)
  b.box(ember, [0, 262.23, 153], [211, 17, 34], 3.441)
  b.box(basalt, [0, -245, 67], [267, 94, 259], 24)
  b.box(iron, [0, -296, 64], [207, 29, 177], 12)
  b.box(grid, [0, -312, 63], [149, 14, 145], 3)
  b.box(light, [0, -316, 74], [114, 13, 16], 3.28)
  for (const s of [-1, 1])
    b.at(
      [0, 0, 0],
      undefined,
      () => {
        b.loft(
          iron,
          [
            [-265, 132, 203, 26, 183, 36],
            [-69, 160, 301, 37, 249, 26],
            [69, 179, 308, 46, 246, 4],
            [169, 138, 272, 46, 246, -7],
            [273, 119, 255, 37, 245, 0],
          ],
          undefined,
          undefined,
          2,
        )
        b.prism(carbon, [252, 0, 276], contour(129, 246, 33), 38, 6.87)
        b.prism(
          ice,
          [271, 0, 279],
          [
            [7, 131],
            [53, 88],
            [66, 51],
            [51, -96],
            [14, -132],
            [-24, -118],
            [-47, -85],
            [-42, 92],
          ],
          27,
          6.725,
        )
        b.box(red, [288, -35, 294], [68.341, 25.714, 7.011], 1.784, [0, 0, 0.219])
        b.box(smoke, [279, 32, 296], [55.19, 64.931, 9.418], 3.497)
        circle(basalt, [279, 41, 302], 22.28, 12, 20)
        circle(chrome, [279, 41, 309], 18.37, 5.284, 20)
        circle(glass, [279, 41, 312], 14.44, 3.831, 21)
        b.sphere(light, [279, 41, 315], 9.16, undefined, 14, 8)
        b.box(gap, [279, 11, 302], [37.341, 8.726, 3.598])
        b.box(pin, [279, 11, 306], [27.292, 5.114, 4.492])
        screw([270, -85.667, 293.41], 9.218)
        b.at([0, 0, 0], [0, 0, 0.236], () => {
          b.box(grid, [307, 42, 25], [79, 179, 381], 17)
          b.box(ice, [329, 112, 25], [49, 67, 363], 9.81)
          b.box(ember, [328, 115, 147], [53.615, 70, 44], 10)
          for (let j = 0; j < 6; j++)
            b.box(iron, [345, 5, -111 + j * 45], [24.124, 121, 26.86], 5.612, [0.429, 0, 0])
        })
        for (let j = 0; j < 2; j++) {
          b.curve(
            j ? red : blackCable(),
            [
              [174, -119, -231],
              [283, -157, -117],
              [341, -136, 12],
              [335, -132, 149],
              [287, -111, 208],
            ],
            j ? 8 : 16,
            25,
          )
          b.curve(
            j ? smoke : copper,
            [
              [178, -212, 78],
              [218, -245, 104 + j * 21],
              [242, -226, 158 + j * 24],
              [243, -158, 211 + j * 16],
              [265, -116, 228],
            ],
            8,
            17,
          )
        }
        // Canted rear fins and skids.
        b.prism(
          ice,
          [158, 0, 0],
          [
            [-423, 68],
            [-410, 168],
            [-401, 283],
            [-364, 292],
            [-189, 169],
            [-55, 141],
            [-61, 85],
          ],
          24,
          5.1,
          [0, -H, -0.273, 'ZXY'],
        )
        b.prism(
          ember,
          [158, 0, 0],
          [
            [-403, 224],
            [-402, 286],
            [-364, 292],
            [-301, 246],
          ],
          26,
          4.311,
          [0, -H, -0.273, 'ZXY'],
        )
        b.rod(iron, [187, -151, -255], [274, -324, -285], 20, 10)
        b.rod(smoke, [245, -139, 79], [274, -324, -217], 18, 12)
        b.box(smoke, [274, -324, -254], [48, 33, 236], 12.861, [0.06, 0, 0])
        b.box(ember, [274, -324, -172], [50.168, 35.112, 58.74], 13.36, [0.06, 0, 0])
        b.box(iron, [152, -193, 135], [34.408, 118.5, 91.717], 10.883, [0.28, 0, 0.34])
        b.box(ice, [173, -251, 158], [49.773, 103.68, 71.441], 7.631, [0.21, 0, 0.34])
        b.box(red, [187, -287, 157], [54, 25.517, 74.124], 4.334, [0.21, 0, 0.34])
        b.at([146, -13, -349], [0, H, 0], () => {
          b.torus(smoke, [0, 0, 0], 50, 12)
        })
      },
      [s, 1, 1],
    )
  circle(iron, [0, -19, -413], 87, 29, 32)
  circle(gap, [0, -19, -433], 69, 18, 24)
  b.torus(red, [0, -19, -443], 56, 8.7)
  b.torus(pin, [0, -19, -447], 39, 5.72)
  b.label('unit', [-109, -8, -402], [68, 70], [0, PI, 0], 0.34)
}
function blackCable() {
  return rubber(0x191c20)
}

function wing(s) {
  const name = s < 0 ? 'port' : 'starboard'
  const center = [s * 613, 68, -57]
  b.node(name, [s * 302, 43, -42])
  b.node(name + 'Fan', center)
  b.piece(name, () => {
    b.at([s * 316, 28, -35], undefined, () => {
      circle(smoke, [0, 0, 0], 63, 184, 22)
      circle(iron, [0, 0, 98], 49, 35, 18)
      circle(copper, [0, 0, 119], 34, 16, 24)
      circle(smoke, [0, 0, 133], 24, 19, 12)
      b.box(iron, [s * 62, 19, 9], [135, 73, 125], 17)
      b.box(ember, [s * 64, 53, 11], [121, 24, 97], 8)
      for (let j = 0; j < 3; j++)
        b.curve(
          j ? basalt : red,
          [
            [0, 0, -94],
            [s * 18, 44, -149 + j * 13],
            [s * 38, 50, -118 + j * 12],
            [s * 73, 10, -112 + j * 15],
          ],
          7,
          12,
          6,
        )
    })
    b.at(center, [0.213, 0, s * 0.138, 'ZXY'], () => {
      // A guarded duct with floating armor sections and rim lighting.
      b.tube(iron, [0, 0, 0], 232, 124, undefined, 52, 268, true)
      b.tube(basalt, [0, 7, 0], 218, 114, undefined, 52, 229, true)
      for (const [y, r, d, m] of [
        [61, 248, 20, ice],
        [48, 225, 9, alu],
        [17, 221, 6, red],
        [-55, 223, 13, smoke],
        [-67, 221, 6, pin],
        [-82, 216, 9, iron],
      ]) {
        b.torus(m, [0, y, 0], r, d, [H, 0, 0], 60, 7)
      }
      for (let i = 0; i < 8; i++) {
        b.at([0, 0, 0], [0, (i * TAU) / 8, 0], () => {
          b.rod(iron, [0, 39, 201], [0, 41, 251], 6, 6)
          b.box(basalt, [0, 37, 248], [26, 84.59, 66.492], 5.67, [0.126, 0, 0])
          b.box(alu, [0, 81.3, 247], [21, 7.58, 39.12], 2.113)
          if (i % 2 === 0) b.rod(smoke, [0, 39, 5], [0, 41, 220], 8.74, 7)
        })
      }
      b.at([0, 0, 0], [-H, 0, 0], () => {
        for (let i = 0; i < 4; i++) {
          const a = i * H
          band(i % 2 === 0 ? ice : ember, 8, 273, 20, 97, a + 0.028, H - 0.056, 11)
          band(smoke, 57, 276, 12, 11, a + 0.023, H - 0.046, 12)
          band(iron, -41, 273, 25, 11, a + 0.037, H - 0.074, 12)
          band(ice, 68, 256, 22, 18, a + 0.071, H - 0.142, 12)
          arc(light, [0, 0, -51], 262, 6.115, a + 0.105, H - 0.21)
        }
        circle(iron, [0, 0, 21], 76, 116, 24, 64)
        circle(basalt, [0, 0, 82], 59, 12, 20)
        circle(ice, [0, 0, 101], 56, 33, 20, 36)
        circle(ember, [0, 0, 121], 33, 11, 14, 24)
        circle(gap, [0, 0, 127], 18, 12, 8)
        b.torus(red, [0, 0, 89], 56, 5.612)
      })
      b.at([0, 0, 275], undefined, () => {
        b.prism(smoke, [0, 10, -1], contour(197, 81, 18), 19, 3.719)
        b.prism(ember, [0, 11, 11], contour(171, 62, 12), 11, 2.788)
        b.label('stripe', [0, 13, 17], [114, 31], undefined, 0.213, 0, 0x191d21)
        for (const t of [-1, 1]) screw([71 * t, 10, 17], 6.735)
        b.box(gap, [0, -20, 12], [162.778, 19.732, 16.42], 4.22)
        b.box(light, [0, -21, 20], [142.4, 8.75, 9.792], 2.746)
      })
      b.at([s * 256, 0, 0], [0, H * s, 0], () => {
        b.box(ice, [0, 9, 0], [224, 116, 41], 12.12)
        b.label('small', [0, 12, 21], [172, 61], undefined, 0.322, 0, 0x151819)
        b.box(smoke, [0, -39, 19], [192, 18, 14], 4.116)
        b.box(cool, [0, -39, 26], [134, 5, 4])
      })
      b.piece(name + 'Fan', () => {
        for (let i = 0; i < 11; i++)
          b.at([0, 0, 0], [0, (TAU * i) / 11, 0], () => {
            b.prism(
              i % 2 ? iron : fog,
              [0, 0, 0],
              [
                [-24, 55],
                [19, 59],
                [82, 186],
                [69, 205],
                [15, 215],
                [-16, 197],
              ],
              8,
              2.511,
              [-H, 0.19, 0.211],
            )
          })
      })
    })
  })
}
b.at(
  [0, 0, 0],
  undefined,
  () => {
    body()
    eye()
    wing(1)
    wing(-1)
  },
  [0.001, 0.001, 0.001],
)
b.save()
