// Authoring helpers. All individual pieces are flattened into indexed, material-batched parts.
import * as T from 'three'
import { artwork as K, sun } from '../src/shared.ts'
import { mkdirSync, writeFileSync } from 'node:fs'

export { T, K }
export const PI = Math.PI,
  H = PI / 2,
  TAU = 2 * PI
export const xyz = v => new T.Vector3(...v)
export function dice(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }
}
export const mat = (hex, rough = 0.54, metal = 0.26, type = K.steel, wear = 0.4, power = 0) => {
  const c = new T.Color(hex).convertLinearToSRGB()
  return [c.r, c.g, c.b, rough, metal, type, wear, power]
}
export const emit = (hex, power = 3) => mat(hex, 0.3, 0.2, K.glow, 0, power)
export const cast = (hex, wear = 0.7) => mat(hex, 0.76, 0.02, K.concrete, wear)
export const rubber = hex => mat(hex, 0.69, 0.01, K.rubber, 0.18)
export const paint = (hex, wear = 0.64) => mat(hex, 0.56, 0.14, K.paint, wear)
export const steel = mat(0x67727b, 0.32, 0.82)
export const black = mat(0x242a2d, 0.4, 0.6)
export const zinc = mat(0xa6afb0, 0.37, 0.76)
export const gap = rubber(0x0d1114)
export const orange = paint(0xf26319),
  yellow = paint(0xefaa28),
  white = paint(0xe4e0d1)
export function shade(m, scale) {
  return [m[0] * scale, m[1] * scale, m[2] * scale, ...m.slice(3)]
}
export function matrix(pos, rot = [0, 0, 0], sc = [1, 1, 1]) {
  const q = rot.isQuaternion ? rot : new T.Quaternion().setFromEuler(new T.Euler(...rot))
  return new T.Matrix4().compose(xyz(pos), q, xyz(sc))
}

// Variable tessellation keeps contact lighting on broad surfaces smooth.
// Each face has a flat center and curved bevels with shared analytic normals.
function roundedBox(size, r, step, seg = 1) {
  const p = [],
    n = [],
    u = [],
    ix = []
  const hh = size.map(x => x * 0.5)
  r = Math.min(...hh.map(v => 0.997 * v), r)
  const core = hh.map(x => x - r)
  function sampling(axis) {
    const a = core[axis],
      s = []
    if (r > 0) for (let j = seg; j > 0; j--) s.push(-a - (r * j) / seg)
    const div = Math.max(1, Math.ceil((2 * a) / step))
    for (let j = 0; j <= div; j++) s.push(-a + (2 * a * j) / div)
    if (r > 0) for (let j = 1; j <= seg; j++) s.push(a + (r * j) / seg)
    return s
  }
  for (let axis = 0; axis < 3; axis++)
    for (const sign of [-1, 1]) {
      const a = (axis + 1) % 3,
        b = (axis + 2) % 3
      const xx = sampling(a),
        yy = sampling(b)
      for (let j = 0; j < yy.length; j++)
        for (let i = 0; i < xx.length; i++) {
          const o = [0, 0, 0],
            dir = [0, 0, 0]
          o[axis] = sign * hh[axis]
          o[a] = xx[i]
          o[b] = yy[j]
          for (let k = 0; k < 3; k++) {
            const d = Math.min(core[k], Math.max(-core[k], o[k]))
            dir[k] = o[k] - d
            o[k] = d
          }
          if (!r) dir[axis] = sign
          const len = Math.hypot(...dir)
          for (let k = 0; k < 3; k++) {
            dir[k] = dir[k] / len
            o[k] += dir[k] * r
          }
          const f = p.length / 3,
            l = xx.length
          p.push(...o)
          n.push(...dir)
          u.push(o[a] / size[a] + 0.5, o[b] / size[b] + 0.5)
          if (i && j) {
            if (sign > 0) ix.push(f - l - 1, f - l, f, f - l - 1, f, f - 1)
            else ix.push(f - l - 1, f, f - l, f - l - 1, f - 1, f)
          }
        }
    }
  const g = geom(p, ix, n, u)
  return g
}
export function geom(p, ix, n = null, uv = null) {
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(p, 3))
  if (ix) g.setIndex(ix)
  if (n) g.setAttribute('normal', new T.Float32BufferAttribute(n, 3))
  else g.computeVertexNormals()
  if (uv) g.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  return g
}
function grid(width, height, step) {
  return new T.PlaneGeometry(width, height, Math.ceil(width / step) || 1, Math.ceil(height / step) || 1)
}
export function contour(w, h, b) {
  const x = w * 0.5,
    y = h * 0.5
  return [
    [-x + b, -y],
    [x - b, -y],
    [x, -y + b],
    [x, y - b],
    [x - b, y],
    [-x + b, y],
    [-x, y - b],
    [-x, -y + b],
  ]
}
export function shape(points) {
  const c = new T.Shape()
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
  c.closePath()
  return c
}

const tempV = new T.Vector3()
const STRIDE = 20
class Batch {
  constructor(name) {
    this.name = name
    this.idx = []
    this.data = []
  }
  append(g, m, atlas) {
    const { position: p, normal: n, uv } = g.attributes
    const start = this.data.length / STRIDE
    for (let i = 0; i < p.count; i++) {
      const u = uv?.getX(i) ?? 0,
        v = uv?.getY(i) ?? 0
      const a = atlas ? atlas[0] + u * atlas[2] : u
      const b = atlas ? atlas[1] + v * atlas[3] : v
      this.data.push(p.getX(i), p.getY(i), p.getZ(i), n.getX(i), n.getY(i), n.getZ(i), ...m, a, b, 1, 1, 1, 1)
    }
    const idx = g.index?.array
    for (let i = 0; i < (idx?.length ?? p.count); i++) this.idx.push(start + (idx ? idx[i] : i))
  }
}

export class Model {
  constructor(name, { step = Infinity, detail = 1 } = {}) {
    this.name = name
    this.step = step
    this.detail = detail
    this.parts = new Map()
    this.frame = new T.Matrix4()
    this.lights = []
    this.blocks = []
    this.sprites = []
    this.nodes = {}
    this.set(name)
  }
  set(name) {
    if (!this.parts.has(name)) this.parts.set(name, new Batch(name))
    this.part = this.parts.get(name)
  }
  piece(name, fn) {
    const old = this.part
    this.set(name)
    fn()
    this.part = old
  }
  at(pos, rot, fn, sc = [1, 1, 1]) {
    const p = this.frame
    this.frame = this.frame.clone().multiply(matrix(pos, rot, sc))
    fn()
    this.frame = p
  }
  world(pos) {
    return xyz(pos).applyMatrix4(this.frame).toArray()
  }
  node(name, pos) {
    this.nodes[name] = this.world(pos)
  }
  add(g, m, pos, rot, scale, atlas) {
    const trans = this.frame.clone().multiply(matrix(pos, rot, scale))
    g.applyMatrix4(trans)
    if (trans.determinant() < 0) {
      if (!g.index) g.setIndex(Array.from({ length: g.attributes.position.count }, (_, i) => i))
      const idx = g.index.array
      for (let i = 0; i < idx.length; i += 3) {
        const t = idx[i + 1]
        idx[i + 1] = idx[i + 2]
        idx[i + 2] = t
      }
    }
    this.part.append(g, m, atlas)
    g.dispose()
  }
  box(m, pos, size, r = 0, rot, step = Infinity, seg = this.detail) {
    const g = r > 0 || step < Infinity ? roundedBox(size, r, step, seg) : new T.BoxGeometry(...size)
    this.add(g, m, pos, rot)
  }
  slab(m, pos, size, r = 0.012, rot, step = this.step) {
    this.box(m, pos, size, r, rot, step, 1)
  }
  plane(m, pos, size, rot, step = Infinity, atlas) {
    this.add(grid(size[0], size[1], step), m, pos, rot, undefined, atlas)
  }
  label(id, pos, size, rot, wear = 0.3, glow = 0, hex = 0xffffff, step = this.step) {
    const atlas = this.atlas[id]
    if (!atlas) throw new Error('Undefined marking ' + id)
    const m = mat(hex, 0.55, 0.05, glow ? K.display : K.label, wear, glow)
    this.plane(m, pos, size, rot, step, atlas)
  }
  tube(m, pos, r, h, rot, seg = 16, rTop = r, open = false, arc = TAU) {
    this.add(new T.CylinderGeometry(rTop, r, h, seg, 1, open, 0, arc), m, pos, rot)
  }
  sphere(m, pos, size, rot, segments = 20, rows = 12) {
    this.add(
      new T.SphereGeometry(1, segments, rows),
      m,
      pos,
      rot,
      typeof size === 'number' ? [size, size, size] : size,
    )
  }
  torus(m, pos, r, t, rot, sections = 28, steps = 6, arc = TAU) {
    this.add(new T.TorusGeometry(r, t, steps, sections, arc), m, pos, rot)
  }
  rod(m, a, b, r, segments = 10, r2 = r) {
    const d = xyz(b).sub(xyz(a))
    const len = d.length()
    const rot = new T.Quaternion().setFromUnitVectors(tempV.set(0, 1, 0), d.normalize())
    this.tube(m, xyz(a).lerp(xyz(b), 0.5).toArray(), r, len, rot, segments, r2)
  }
  beam(m, a, b, w, d = w, r = 0) {
    const dir = xyz(b).sub(xyz(a))
    const len = dir.length()
    const rot = new T.Quaternion().setFromUnitVectors(tempV.set(0, 1, 0), dir.normalize())
    this.box(m, xyz(a).lerp(xyz(b), 0.5).toArray(), [w, len, d], r, rot)
  }
  curve(m, points, r, steps = 20, sides = 8) {
    const c = new T.CatmullRomCurve3(points.map(xyz))
    this.add(new T.TubeGeometry(c, steps, r, sides), m, [0, 0, 0])
  }
  prism(m, pos, points, d, r = 0.001, rot, holes = [], seg = 1) {
    const c = shape(points)
    for (const h of holes) c.holes.push(shape(h))
    r = Math.min(d * 0.45, r)
    const g = new T.ExtrudeGeometry(c, {
      depth: d - 2 * r,
      bevelEnabled: r > 0,
      bevelThickness: r,
      bevelSize: r,
      bevelSegments: seg,
      curveSegments: 2,
    })
    g.translate(0, 0, r - d / 2)
    g.deleteAttribute('uv')
    this.add(g, m, pos, rot)
  }
  // Loft profiles in local XY along Z. Section entries are [z, w, h, corner, cx, cy].
  loft(m, sections, pos = [0, 0, 0], rot, round = 1) {
    const p = [],
      ix = [],
      uv = []
    for (const [z, w, h, c, x = 0, y = 0] of sections) {
      for (let j = 0; j < 4; j++)
        for (let i = 0; i <= round; i++) {
          const a = (j + i / round) * H
          const sx = j === 0 || j === 3 ? 1 : -1,
            sy = j < 2 ? 1 : -1
          p.push(x + sx * (w / 2 - c) + Math.cos(a) * c, y + sy * (h / 2 - c) + Math.sin(a) * c, z)
          uv.push(0.5, 0.5)
        }
    }
    const n = (round + 1) * 4
    for (let k = 0; k < sections.length - 1; k++)
      for (let i = 0; i < n; i++) {
        const a = k * n + i,
          b = k * n + ((i + 1) % n)
        ix.push(a, b, b + n, a, b + n, a + n)
      }
    for (const s of [-1, 1]) {
      const offset = s > 0 ? (sections.length - 1) * n : 0,
        start = p.length / 3
      for (let i = 0; i < n; i++) {
        p.push(...p.slice((offset + i) * 3, (offset + i) * 3 + 3))
        uv.push(0, 0)
        if (i > 1) ix.push(start, start + i - (s > 0 ? 1 : 0), start + i - (s < 0 ? 1 : 0))
      }
    }
    this.add(geom(p, ix, null, uv), m, pos, rot)
  }
  light(pos, color, strength, radius, area = 0.2) {
    this.lights.push([...this.world(pos), ...new T.Color(color).toArray(), strength, radius, area])
  }
  flare(pos, color, size, power = 1) {
    this.sprites.push({ pos: this.world(pos), color, size, power })
  }
  solid(pos, w, h, d) {
    const [x, y, z] = this.world(pos)
    const ex = Math.abs(this.frame.elements[0]),
      ez = Math.abs(this.frame.elements[8])
    this.blocks.push({ x, y: y - h / 2, z, w: w * ex + d * ez, h, d: w * ez + d * ex })
  }
  save() {
    mkdirSync('.work', { recursive: true })
    const meta = {
      name: this.name,
      sun,
      lights: this.lights,
      blocks: this.blocks,
      sprites: this.sprites,
      nodes: this.nodes,
      parts: [],
      stride: STRIDE,
    }
    const data = []
    for (const [name, b] of this.parts) {
      if (!b.idx.length) continue
      const v = new Float32Array(b.data),
        idx = new Uint32Array(b.idx)
      if (!v.every(Number.isFinite))
        throw Error('Invalid data in ' + name + ' ' + v.findIndex(x => !Number.isFinite(x)))
      if (v.length % STRIDE || idx.length % 3) throw Error('Malformed part ' + name)
      meta.parts.push({ name, v: v.length / STRIDE, i: idx.length })
      data.push(Buffer.from(v.buffer), Buffer.from(idx.buffer))
    }
    const path = '.work/' + this.name
    writeFileSync(path + '.json', JSON.stringify(meta))
    writeFileSync(path + '.raw', Buffer.concat(data))
    console.log(this.name, meta.parts.map(p => p.name + ' ' + p.i / 3 + ' tris').join(', '))
  }
}
