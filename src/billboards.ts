import * as T from 'three'
import type { Stage } from './render.ts'
import vertexShader from './glsl/billboard.vert?raw'
import fragmentShader from './glsl/billboard.frag?raw'

const max = 2600

/** Translucent atlas-free effects. Zero output alpha adds light. Dense particles
 *  use premultiplied alpha to attenuate their background in the same batch. */
export class Billboards {
  private geo = new T.InstancedBufferGeometry()
  private data = new T.InstancedInterleavedBuffer(new Float32Array(max * 14), 14)
  private n = 0
  private center = new T.Vector3()
  private travel = new T.Vector3()
  constructor(stage: Stage) {
    this.data.setUsage(T.DynamicDrawUsage)
    const plane = new T.PlaneGeometry(1, 1)
    this.geo.setIndex(plane.index)
    this.geo.setAttribute('position', plane.attributes.position)
    for (const [name, count, offset] of [
      ['origin', 3, 0],
      ['segment', 3, 3],
      ['format', 4, 6],
      ['ink', 4, 10],
    ] as const) {
      this.geo.setAttribute(name, new T.InterleavedBufferAttribute(this.data, count, offset))
    }
    const m = new T.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms: stage.shared,
      transparent: true,
      depthWrite: false,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneMinusSrcAlphaFactor,
      side: T.DoubleSide,
      forceSinglePass: true,
    })
    const mesh = new T.Mesh(this.geo, m)
    mesh.frustumCulled = false
    mesh.renderOrder = 27
    this.geo.instanceCount = 0
    stage.world.add(mesh)
  }
  begin() {
    this.n = 0
  }
  add(
    p: T.Vector3,
    w: number,
    h: number,
    kind: number,
    r: number,
    g: number,
    b: number,
    a: number,
    angle = 0,
    tail?: T.Vector3,
  ) {
    if (this.n >= max || a <= 0.0001 || w < 0 || h < 0) return
    const i = this.n++ * 14,
      d = this.data.array
    d[i] = p.x
    d[i + 1] = p.y
    d[i + 2] = p.z
    d[i + 3] = tail?.x ?? 0
    d[i + 4] = tail?.y ?? 0
    d[i + 5] = tail?.z ?? 0
    d[i + 6] = w
    d[i + 7] = h
    d[i + 8] = angle
    d[i + 9] = kind
    d[i + 10] = r
    d[i + 11] = g
    d[i + 12] = b
    d[i + 13] = a
  }
  segment(start: T.Vector3, end: T.Vector3, w: number, r: number, g: number, b: number, alpha: number) {
    this.center.lerpVectors(start, end, 0.5)
    this.travel.subVectors(end, start)
    this.add(this.center, w, w, 2, r, g, b, alpha, 0, this.travel)
  }
  finish() {
    this.geo.instanceCount = this.n
    this.data.clearUpdateRanges()
    this.data.addUpdateRange(0, this.n * 14)
    this.data.needsUpdate = true
  }
}
