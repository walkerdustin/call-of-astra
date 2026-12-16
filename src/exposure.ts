/** Offline frame sampler used by tools/film.mjs. Development-only entry,
 * entirely absent from the shipped JS. Accumulation is done in linear light.
 */
import * as T from 'three'
import { hdr } from './post.ts'
import type { Game } from './game.ts'

function halton(index: number, base: number) {
  let sum = 0,
    unit = 1
  for (let n = index; n > 0; n = Math.floor(n / base)) {
    unit /= base
    sum += unit * (n % base)
  }
  return sum
}

export class Exposure {
  private stage
  private director
  private shot = hdr(false)
  private total = hdr(false)
  private weight = { value: 1 }
  private composite = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private gather: T.ShaderMaterial
  private resolve: T.ShaderMaterial
  private quad: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>
  private width: number
  private height: number
  constructor(game: Game, scale: number) {
    const s = (this.stage = game.stage)
    this.director = game.director
    game.menu.show(null)
    this.director.reset()
    s.resize(scale)
    this.width = s.renderer.domElement.width
    this.height = s.renderer.domElement.height
    this.shot.setSize(this.width, this.height)
    this.total.setSize(this.width, this.height)
    const shader = {
      depthTest: false,
      depthWrite: false,
      vertexShader: `
        varying vec2 coord;
        void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}`,
      fragmentShader: `
        uniform sampler2D source;
        uniform float power;
        uniform float scale;
        varying vec2 coord;
        void main(){
          vec3 c=texture2D(source,coord).rgb;
          gl_FragColor=vec4(pow(max(vec3(.00001),c),vec3(power))*scale,scale);
        }`,
    }
    this.gather = new T.ShaderMaterial({
      ...shader,
      uniforms: { source: { value: this.shot.texture }, power: { value: 2.2 }, scale: this.weight },
      transparent: true,
      blending: T.CustomBlending,
      blendSrc: T.OneFactor,
      blendDst: T.OneFactor,
    })
    this.resolve = new T.ShaderMaterial({
      ...shader,
      uniforms: { source: { value: this.total.texture }, power: { value: 1 / 2.2 }, scale: { value: 1 } },
    })
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2), this.gather)
    this.quad.frustumCulled = false
  }

  capture(count: number, sample: (phase: number) => number) {
    const s = this.stage,
      r = s.renderer
    const lenses = [s.camera, s.nearCamera]
    this.weight.value = 1 / count
    this.quad.material = this.gather
    r.setRenderTarget(this.total)
    r.clear()
    for (let i = 0; i < count; i++) {
      const time = sample((i + 0.5) / count)
      // A subpixel sequence anti-aliases the whole scene including decals.
      const x = count > 1 ? ((halton(i + 1, 2) - 0.5) * 2) / this.width : 0
      const y = count > 1 ? ((halton(i + 1, 3) - 0.5) * 2) / this.height : 0
      for (const lens of lenses) {
        lens.projectionMatrix.elements[8] += x
        lens.projectionMatrix.elements[9] += y
        lens.projectionMatrixInverse.copy(lens.projectionMatrix).invert()
      }
      s.draw(time, this.shot)
      for (const lens of lenses) {
        lens.projectionMatrix.elements[8] -= x
        lens.projectionMatrix.elements[9] -= y
        lens.projectionMatrixInverse.copy(lens.projectionMatrix).invert()
      }
      r.setRenderTarget(this.total)
      r.render(this.quad, this.composite)
    }
    this.quad.material = this.resolve
    r.setRenderTarget(null)
    r.render(this.quad, this.composite)
    return r.domElement
  }

  film(index: number, samples: number) {
    // Use a forward shutter within each 60 Hz frame. No pixels from the next
    // cut can leak into the preceding frame.
    return this.capture(samples, u => this.director.frame((index + u * 0.48) / 60))
  }
}
