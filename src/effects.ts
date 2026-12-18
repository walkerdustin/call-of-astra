import * as T from 'three'
import { Billboards } from './billboards.ts'
import { Casings } from './casings.ts'
import { Fallout, fragmentCount } from './fallout.ts'
import { Wreckage } from './wreckage.ts'
import type { Stage } from './render.ts'
import type { Contact } from './drill.ts'
import type { Vesper } from './vesper.ts'
import type { Model } from './assets.ts'
import { clamp, random, ramp } from './math.ts'

const v = new T.Vector3(),
  w = new T.Vector3(),
  q = new T.Vector3(),
  axis = new T.Vector3(0, 0, 1)
const dummy = new T.Object3D()
const maxChips = 126,
  maxMarks = 76

type Flake = {
  p: T.Vector3
  v: T.Vector3
  start: number
  life: number
  size: number
  index: number
  kind: 'spark' | 'chip' | 'plume' | 'fire' | 'ember'
}
type Blast = { p: T.Vector3; t: number; size: number }
type Trace = { start: T.Vector3; end: T.Vector3; t: number; ads: number; pistol: boolean }

function debris(s: Stage) {
  const m = new T.ShaderMaterial({
    uniforms: s.shared,
    vertexShader: `
    varying vec3 pigment;
    uniform vec3 sunlight;
    uniform vec3 eye;
    uniform mat4 lightVP;
    uniform highp sampler2DShadow lightDepth;
    uniform float cooling;
    void main(){
      vec4 world=instanceMatrix*vec4(position,1.);
      vec3 n=normalize(mat3(instanceMatrix)*normal);
      vec3 view=normalize(eye-world.xyz);
      vec3 H=normalize(view+sunlight);
      vec3 edge=vec3(.69,.66,.59)*(1.-abs(normal.z));
      float fresnel=pow(1.-clamp(dot(n,view),0.,1.),4.);
      float shine=pow(max(0.,dot(H,n)),15.);
      vec3 shadow=(lightVP*world).xyz*.5+.5;
      float sun=texture(lightDepth,shadow-vec3(0.,0.,.0004));
      vec3 base=mix(instanceColor,edge,.49*(1.-abs(normal.z)));
      pigment=base*(vec3(.21,.291,.36)+vec3(2.42,2.1,1.82)*sun*max(0.,dot(n,sunlight)));
      pigment+=vec3(.59,.79,1.)*(.018+fresnel*.339+sun*shine*1.911);
      pigment+=vec3(3.21,.467,.04)*cooling*(1.-abs(normal.z))*step(.59,fract(float(gl_InstanceID)*.4687));
      gl_Position=projectionMatrix*viewMatrix*world;
    }`,
    fragmentShader: `varying vec3 pigment;
    void main(){gl_FragColor=vec4(pigment,1.);}`,
  })
  // Thin torn laminate, with a folded corner to catch the back light.
  const contour = new T.Shape()
  contour.moveTo(-0.61, 0.326)
  for (const [x, y] of [
    [-0.36, -0.411],
    [0.007, -0.514],
    [0.482, -0.19],
    [0.449, 0.102],
    [0.611, 0.304],
    [0.032, 0.511],
    [-0.27, 0.316],
  ])
    contour.lineTo(x, y)
  contour.closePath()
  const g = new T.ExtrudeGeometry(contour, {
    depth: 0.116,
    bevelSegments: 1,
    bevelSize: 0.036,
    bevelThickness: 0.045,
  })
  const p = g.attributes.position
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i)
    p.setZ(i, p.getZ(i) + 0.62 * Math.max(0, x - 0.171) - 0.074)
  }
  g.computeVertexNormals()
  const chips = new T.InstancedMesh(g, m, maxChips)
  const colors = [0xd4cfc1, 0x353942, 0xc3360c, 0x22262b, 0x75797c, 0x15191e]
  for (let i = 0; i < maxChips; i++) chips.setColorAt(i, new T.Color(colors[i % colors.length]))
  chips.count = 0
  chips.frustumCulled = false
  chips.instanceMatrix.setUsage(T.DynamicDrawUsage)
  return chips
}
function impacts(stage: Stage) {
  const m = new T.ShaderMaterial({
    vertexShader: `
      varying vec2 vUV;
      void main(){
        vUV=uv*2.-1.;
        gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader: `
      varying vec2 vUV;
      uniform sampler2D patina;
      void main(){
        vec3 noise=texture2D(patina,vUV*.5).rgb;
        float d=length(vUV)+.23*(noise.g-.5)+.28*(noise.b-.3);
        float mask=1.-smoothstep(.228,.81,d);
        vec3 color=mix(vec3(.006,.01,.014),vec3(.243,.259,.26),smoothstep(.19,.328,d));
        color*=.53+.67*noise.r;
        color+=max(0.,1.-d*6.)*vec3(.24,.041,.002);
        gl_FragColor=vec4(color,mask);
      }`,
    uniforms: stage.shared,
    transparent: true,
    depthWrite: false,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
  })
  const marks = new T.InstancedMesh(new T.PlaneGeometry(1, 1), m, maxMarks)
  marks.instanceMatrix.setUsage(T.DynamicDrawUsage)
  marks.count = 0
  marks.frustumCulled = false
  return marks
}

function snow(stage: Stage) {
  const material = new T.ShaderMaterial({
    uniforms: stage.shared,
    vertexShader: `
      uniform float time;
      uniform mat4 lightVP;
      varying vec3 shadowCoord;
      uniform float screenHeight;
      attribute float seed;
      varying float glint;
      void main(){
        vec3 p=position;
        float outside=step(13.9,position.z);
        p.x=mod(p.x+time*(.325+seed*.471)*(1.+outside*1.441)+outside*.293*sin(position.y+time*1.873),20.)-10.;
        p.z+=.205*cos(seed*74.+time*.454)+.091*sin(time*1.52+position.y*4.);
        p.y=mod(p.y-time*(.157+seed*.068)*(1.+outside*1.72),9.);
        shadowCoord=(lightVP*vec4(p,1.)).xyz*.5+.5;
        vec4 mv=viewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        float fade=smoothstep(.35,2.1,-mv.z)*(1.-smoothstep(14.,25.,-mv.z));
        gl_PointSize=clamp(screenHeight*.014/(-mv.z+.001)*(seed+.61)*(1.+outside*.364),1.,10.);
        glint=fade*(.73+.27*cos(seed*72.+time*2.7))*(1.+outside*.688);
      }`,
    fragmentShader: `
      varying float glint;
      varying vec3 shadowCoord;
      uniform highp sampler2DShadow lightDepth;
      void main(){
        float sun=texture(lightDepth,shadowCoord);
        vec2 p=gl_PointCoord*2.-1.;
        float f=max(0.,1.-dot(p,p));
        gl_FragColor=vec4(vec3(.744,.922,1.061),f*f*glint*(.071+sun*.75));
      }`,
    transparent: true,
    blending: T.AdditiveBlending,
    depthWrite: false,
  })
  const g = new T.BufferGeometry(),
    rng = random(159)
  const interior = 2321,
    count = interior + 1554
  const p = new Float32Array(count * 3),
    size = new Float32Array(count)
  for (let i = 0; i < count; i++) {
    p[3 * i] = rng() * 20
    p[3 * i + 1] = rng() * 9
    p[3 * i + 2] = i < interior ? rng() * 27 - 13.5 : 14.781 + rng() * 12.26
    size[i] = rng()
  }
  g.setAttribute('position', new T.BufferAttribute(p, 3))
  g.setAttribute('seed', new T.BufferAttribute(size, 1))
  const points = new T.Points(g, material)
  points.frustumCulled = false
  points.renderOrder = 16
  stage.world.add(points)
}

export class Effects {
  batch: Billboards
  wreckage: Wreckage
  fallout: Fallout
  private stage: Stage
  private marks: T.InstancedMesh
  private chips: ReturnType<typeof debris>
  private markIndex = 0
  private rng = random(12)
  private bits: Flake[] = []
  private blasts: Blast[] = []
  private traces: Trace[] = []
  private lamps: { p: T.Vector3; c: T.Color; w: number; a: number }[]
  readonly casings: Casings
  constructor(s: Stage, room: Model, drone: Model, pistol: Model) {
    this.casings = new Casings(s, pistol.parts.brass)
    this.stage = s
    this.wreckage = new Wreckage(s, drone)
    this.chips = debris(s)
    const fragments = new T.InstancedMesh(this.chips.geometry, this.chips.material, fragmentCount)
    this.fallout = new Fallout(fragments)
    s.world.add(fragments)
    this.batch = new Billboards(s)
    this.marks = impacts(s)
    s.world.add(this.marks, this.chips)
    this.lamps = room.meta.sprites.map(f => ({
      p: new T.Vector3(...f.pos),
      c: new T.Color(f.color),
      w: f.size,
      a: f.power,
    }))
    snow(s)
  }
  reset() {
    this.rng = random(12)
    this.wreckage.reset()
    this.casings.reset()
    this.bits.length = this.blasts.length = this.traces.length = 0
    this.chips.count = this.marks.count = this.markIndex = 0
    this.batch.begin()
    this.batch.finish()
    for (const c of this.stage.shared.impulseColor.value) c.setScalar(0)
    for (const p of this.stage.shared.pods.value) p.setScalar(100)
  }
  intoRoom(tip: T.Vector3) {
    const s = this.stage,
      eye = s.camera.position
    // Convert the viewmodel position to the scene frustum, preserving its screen projection.
    const tipView = tip.clone().sub(eye).applyQuaternion(s.camera.quaternion.clone().invert())
    const ratio = Math.tan((s.camera.fov * Math.PI) / 360) / Math.tan((s.nearCamera.fov * Math.PI) / 360)
    tipView.x *= ratio
    tipView.y *= ratio
    return tipView.applyQuaternion(s.camera.quaternion).add(eye)
  }
  pulse(t: number, tip: T.Vector3, ads: number, end: T.Vector3, pistol = false) {
    const s = this.stage
    const start = this.intoRoom(tip)
    this.traces.push({ start, end: end.clone(), t, ads, pistol })
    for (let i = 0; i < 2; i++) {
      const vv = w.set(this.rng() * 0.2, 0.494 + this.rng() * 0.6, -0.31).applyQuaternion(s.camera.quaternion)
      this.seed(
        start,
        vv,
        t,
        (pistol ? 0.229 : 0.183) + this.rng() * 0.11,
        (pistol ? 0.084 : 0.12) + this.rng() * 0.114,
        'plume',
      )
    }
  }
  shot(t: number, tip: T.Vector3, ads: number, hit: Contact, pistol = false) {
    this.pulse(t, tip, ads, hit.point, pistol)
    const eye = this.stage.camera.position
    if (hit.drone) {
      if (hit.killed) this.explode(t, hit.drone.pod, hit.core ? 1.12 : 0.929)
      else this.ricochet(t, hit.point, hit.normal, 0.67)
    } else if (hit.point.distanceTo(eye) < 39) {
      this.ricochet(t, hit.point, hit.normal, 0.33)
      dummy.position.copy(hit.point).addScaledVector(hit.normal, 0.0043)
      dummy.quaternion.setFromUnitVectors(axis, hit.normal)
      dummy.rotateZ(this.rng() * 6.28)
      dummy.scale.setScalar(0.142 + this.rng() * 0.042)
      dummy.updateMatrix()
      this.marks.setMatrixAt(this.markIndex, dummy.matrix)
      this.markIndex = (this.markIndex + 1) % maxMarks
      this.marks.count = Math.min(this.marks.count + 1, maxMarks)
      this.marks.instanceMatrix.needsUpdate = true
    }
  }
  private seed(p: T.Vector3, vel: T.Vector3, t: number, life: number, size: number, kind: Flake['kind']) {
    this.bits.push({ p: p.clone(), v: vel.clone(), start: t, life, size, index: this.rng() * 100, kind })
  }
  ricochet(t: number, p: T.Vector3, n: T.Vector3, size = 1, spray = false) {
    this.blasts.push({ p: p.clone().addScaledVector(n, 0.043), t, size: size * (spray ? 0.151 : 0.318) })
    for (let i = 0; i < Math.round(36 * size); i++) {
      this.direction(v)
        .addScaledVector(n, 1.16)
        .multiplyScalar((2 + this.rng() * 5.156) * Math.sqrt(size) * (spray ? 0.671 : 1))
      this.seed(
        p,
        v,
        t,
        0.116 + this.rng() * 0.323,
        (0.013 + this.rng() * 0.017) * (spray ? 0.417 : 1),
        'spark',
      )
    }
    for (let i = 0; i < 3; i++) {
      this.direction(v).add(n).multiplyScalar(0.717)
      this.seed(p, v, t, 0.288 + this.rng() * 0.391, 0.21 + this.rng() * 0.578, 'plume')
    }
  }
  private direction(out: T.Vector3) {
    const y = this.rng() * 2 - 1,
      a = this.rng() * 6.283185,
      k = Math.sqrt(1 - y * y)
    return out.set(Math.cos(a) * k, y, Math.sin(a) * k)
  }
  /** Fragmented door hardware and the spark fan follow the same clock as
   * the hinges. Nothing here visits the drone, hit or scoring paths. */
  breach(t: number, p: T.Vector3) {
    const r = this.rng
    this.blasts.push({ p: p.clone().add(w.set(0, 0, 0.117)), t, size: 1.946 })
    for (let i = 0; i < 304; i++) {
      const direction = i % 4 === 0 ? -1 : 1
      this.direction(v)
      v.z = direction * (Math.abs(v.z) * 0.638 + 0.153)
      v.y += 0.076
      v.multiplyScalar(2.631 + r() ** 1.54 * 22.293)
      w.copy(p).addScaledVector(v, 0.009)
      this.seed(w, v, t + 0.027 * r(), 0.226 + r() * 0.937, 0.012 + r() * 0.024, 'spark')
    }
    for (let i = 0; i < 61; i++) {
      this.direction(v).multiplyScalar(3.616 + r() ** 2 * 9.826)
      v.z = (i % 3 ? -1 : 1) * (0.627 + Math.abs(v.z) * 0.609)
      v.y += 2.18
      w.copy(p).addScaledVector(v, 0.023)
      this.seed(w, v, t + 0.021 * r(), 1.287 + r() * 1.578, 0.031 + r() ** 2.344 * 0.241, 'chip')
    }
    // Buoyant flecks linger in the wake as the operator crosses the threshold.
    for (let i = 0; i < 83; i++) {
      w.set((r() - 0.5) * 2.247, 0.298 + r() * 1.571, 14.014 + (r() - 0.5) * 1.637)
      v.set((r() - 0.454) * 1.84, 0.224 + 1.794 * r(), (r() - 0.619) * 1.793)
      this.seed(w, v, t + 0.162 + r() * 0.463, 0.637 + 1.619 * r(), 0.011 + 0.023 * r(), 'ember')
    }
    for (const side of [-1, 1]) {
      for (let i = 0; i < 3; i++) {
        w.set(side * 1.325, 0.327 + i * 1.173, 14.04)
        this.ricochet(t + 0.168 + r() * 0.114, w, q.set(-side, 0.133, 0.672), 0.77, true)
      }
    }
  }
  explode(t: number, pod: Vesper, size = 1) {
    const p = pod.root.position
    this.wreckage.release(pod, t)
    const r = this.rng
    this.blasts.push({ p: p.clone(), t, size })
    for (let i = 0; i < 121; i++) {
      this.direction(v).multiplyScalar((1.788 + Math.pow(r(), 1.72) * 17.562) * size)
      v.y += 0.263
      this.seed(p, v, t + r() * 0.041, 0.158 + r() * 0.67, 0.012 + r() * 0.051, 'spark')
    }
    for (let i = 0; i < 39; i++) {
      this.direction(v).multiplyScalar((1.346 + r() * 6.911) * size)
      v.y += 1.46
      w.copy(p).addScaledVector(v, 0.036)
      this.seed(w, v, t, 0.619 + r() * 1.14, (0.039 + r() ** 3 * 0.202) * size, 'chip')
    }
    for (let i = 0; i < 24; i++) {
      this.direction(v).multiplyScalar((0.76 + r() * 1.99) * size)
      v.y += i % 2 ? 0.387 : 0.826
      w.copy(p).addScaledVector(v, 0.096)
      this.seed(w, v, t, 0.346 + r() * 0.933, (0.881 + r() * 1.131) * size, 'plume')
      this.seed(w, v, t + r() * 0.031, 0.115 + r() * 0.267, (0.373 + r() * 0.847) * size, 'fire')
    }
  }
  private lamp(i: number, p: T.Vector3, r: number, g: number, b: number) {
    const u = this.stage.shared
    u.impulsePos.value[i].copy(p)
    u.impulseColor.value[i].set(r, g, b)
  }
  begin(t: number) {
    const s = this.stage
    this.batch.begin()
    for (const c of s.shared.impulseColor.value) c.setScalar(0)
    for (const p of s.shared.pods.value) p.setScalar(100)
    for (const { p, c, w, a } of this.lamps) {
      const f = a * (0.8 + 0.2 * Math.sin(t * 5 + p.x))
      this.batch.add(p, w, w, 0, c.r, c.g, c.b, f)
    }
    for (const sign of [-1, 1])
      for (let i = 0; i < 9; i++) {
        const f = (t * 0.146 + i * 0.117) % 1
        const x = sign * (7.8 - 0.84 * f) + Math.sin(7 * f) * 0.428
        v.set(x, 0.22 + f * 2.935, -9.61 + f * 1.238)
        const size = 0.61 + 3.731 * f
        this.batch.add(v, size, size, 3, 0.399, 0.536, 0.616, 0.15 * Math.sin(f * Math.PI), i - f * 1.358)
      }
  }
  drone(pod: Vesper, index: number, power = 1, hero = false) {
    if (!pod.root.visible) return
    const s = this.stage
    s.shared.pods.value[index].copy(pod.root.position)
    v.copy(pod.eye).applyQuaternion(pod.root.quaternion).add(pod.root.position)
    const dist = v.distanceTo(s.camera.position)
    const facing = w
      .copy(axis)
      .applyQuaternion(pod.root.quaternion)
      .dot(q.subVectors(s.camera.position, v).normalize())
    const a = power * ramp(0.28, 0.92, facing)
    const spot = hero ? 0.78 : clamp(0.65 + dist * 0.023, 0.71, 1.27)
    this.batch.add(v, spot, spot, 0, 1.33, 0.034, 0.002, a * 0.817)
    this.batch.add(v, hero ? 1.891 : 1.886, 0.086, 1, 2.381, 0.093, 0.017, a * (hero ? 0.781 : 0.537))
    if (hero) this.batch.add(v, 4.087, 0.049, 1, 1.786, 0.242, 0.029, a * 0.449)
  }

  finish(t: number) {
    const bill = this.batch
    this.wreckage.draw(t, bill)
    this.casings.draw(t)
    let count = 0,
      last = 0
    for (const bit of this.bits) {
      const seconds = t - bit.start
      if (seconds > bit.life) continue
      this.bits[last++] = bit
      if (seconds < 0) continue
      const { p, v: velocity, life, index, size, kind } = bit
      const phase = seconds / life
      const fade = 1 - ramp(0.32, 1, phase)
      if (kind === 'plume' || kind === 'fire') {
        const fire = kind === 'fire'
        v.copy(p).addScaledVector(velocity, seconds * (1 - phase * 0.347))
        v.y += 0.571 * seconds * seconds
        const w = size * (0.35 + phase * 1.418)
        if (fire) bill.add(v, w, w, 4, 5.68, 1.468 * (1 - phase), 0.122, fade, index + phase * 0.645)
        else {
          const heat = 1 - ramp(0.07, 0.28, phase)
          const lit = 1 - ramp(0.0, 0.404, phase)
          bill.add(
            v,
            w,
            w,
            3,
            0.056 + heat * 0.843 + lit * 0.216,
            0.073 + heat * 0.362 + lit * 0.051,
            0.089 + heat * 0.087,
            fade * ramp(0, 0.132, phase) * 0.609,
            index + phase * 0.794,
          )
        }
        continue
      }
      if (kind === 'ember') {
        const speed = Math.exp(-seconds * 1.122)
        v.copy(p).addScaledVector(velocity, 1 - speed)
        v.x += 0.099 * Math.sin(index + seconds * 4.196)
        v.y += 0.386 * seconds + 0.067 * Math.sin(seconds * 4.517 + index)
        const flicker = fade * ramp(0, 0.044, phase) * (0.614 + 0.386 * Math.cos(index + 23.39 * seconds))
        w.copy(velocity).multiplyScalar(speed * 0.023)
        w.y += 0.009
        bill.add(v, size, size * 0.437, 2, 4.769, 0.945, 0.048, flicker, 0, w)
        bill.add(v, size * 8, size * 8, 0, 1.176, 0.176, 0.016, flicker * 0.517)
        continue
      }
      const chip = kind === 'chip'
      const drag = chip ? 0.762 : 1.877
      const dx = (1 - Math.exp(-seconds * drag)) / drag
      v.copy(p).addScaledVector(velocity, dx)
      const g = chip ? 11.2 : 7.357
      v.y -= g * seconds * seconds
      if (v.y < 0) {
        if (!chip) continue
        const bounce = Math.sqrt(-v.y / g)
        v.y = Math.max(0.018, 0.304 * Math.sin(bounce * 10.31) * Math.exp(-bounce * 2.15))
      }
      if (chip) {
        if (count >= maxChips) continue
        dummy.position.copy(v)
        const spin = (seconds * 3.79 + index) * 5.525
        dummy.rotation.set(spin, spin * 0.263, spin * 0.725)
        const s = size * (1 - ramp(0.79, 1, phase))
        dummy.scale.set(s, s * (0.617 + 0.287 * Math.sin(index)), s * 0.688)
        dummy.updateMatrix()
        this.chips.setMatrixAt(count++, dummy.matrix)
        if (phase < 0.26 && index > 51) bill.add(v, s * 2.9, s * 2.9, 0, 1.29, 0.21, 0.028, 1 - phase / 0.26)
      } else {
        w.copy(velocity).multiplyScalar(Math.exp(-seconds * drag) * 0.028)
        w.y -= 2 * g * seconds * 0.028
        bill.add(v, size, size, 2, 6.32, 1.985 * (1 - phase) + 0.412, 0.081, fade, 0, w)
      }
    }
    this.bits.length = last
    this.chips.count = count
    if (count) this.chips.instanceMatrix.needsUpdate = true
    let lamp = 1
    last = 0
    for (const explosion of this.blasts) {
      const { p, t: start, size } = explosion,
        age = t - start
      if (age > 0.37) continue
      this.blasts[last++] = explosion
      if (age < 0) continue
      const hot = Math.exp(-age * 18.76)
      const radius = size * (0.805 + age * 7.26)
      bill.add(p, radius * 3.92, radius * 3.92, 0, 5.33, 1.76, 0.363, hot)
      bill.add(p, radius * 1.7, radius * 1.7, 4, 7.77, 3.966, 0.971, hot)
      bill.add(p, radius * 7, 0.256 * size, 1, 7.15, 2.426, 0.51, hot)
      bill.add(p, size * (1 + age * 13.53), size * (1 + age * 13.53), 5, 1.523, 0.494, 0.101, hot * 0.844)
      const pulse = hot * size * 8
      if (lamp < 4) this.lamp(lamp++, p, pulse, pulse * 0.273, pulse * 0.054)
    }
    this.blasts.length = last
    last = 0
    for (const trace of this.traces) {
      const { start, end, t: time, ads, pistol } = trace,
        age = t - time
      if (age > 0.077) continue
      this.traces[last++] = trace
      if (age < 0) continue
      const f = 1 - ramp(0.006, pistol ? 0.053 : 0.069, age)
      const dist = start.distanceTo(end)
      v.lerpVectors(start, end, clamp(0.104 / Math.max(0.25, dist)))
      const width = (0.352 + Math.cos(time * 931) * 0.091) * (1 - ads * 0.3) * (pistol ? 0.72 : 1)
      bill.add(v, width * 1.55, width * 1.55, 0, 4.918, 1.546, 0.259, f)
      if (pistol) {
        bill.add(v, width * 1.169, width * 0.879, 8, 11.353, 4.931, 1.421, f, time * 0.984)
        bill.add(v, width * 0.811, width * 0.848, 4, 3.338, 1.473, 0.324, f, time * 0.534)
      } else bill.add(v, width, width, 7, 9.127, 3.688, 0.94, f, time * 47.75)
      bill.add(v, width * 2.37, width * 0.163, 1, 3.199, 1.041, 0.126, f)
      w.lerpVectors(start, end, clamp(age / 0.039 + 0.072))
      q.lerpVectors(start, end, clamp(age / 0.039 + 0.552))
      bill.segment(w, q, 0.022, 5.493, 1.597, 0.192, f)
      this.lamp(0, v, f * 0.293, f * 0.095, f * 0.016)
    }
    this.traces.length = last
    bill.finish()
  }
}
