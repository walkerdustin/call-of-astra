import * as T from 'three'
import composite from './glsl/composite.frag?raw'
import shafts from './glsl/shafts.frag?raw'
import contact from './glsl/contact.frag?raw'

const fullScreen = /* glsl */ `
varying vec2 vUv;
void main(){
  vUv=position.xy*.5+.5;
  gl_Position=vec4(position.xy,0.,1.);
}`

// Dual-filter bloom. Each successive pass integrates a wider highlight footprint.
const glow = /* glsl */ `
varying vec2 vUv;
uniform sampler2D source;
uniform vec2 radius;
uniform float threshold;
vec3 samplePoint(vec2 p){return texture2D(source,p).rgb;}
void main(){
  vec2 a=radius,b=radius*vec2(-1.,1.);
  vec3 c=samplePoint(vUv)*.25;
  c+=.125*(samplePoint(vUv+a)+samplePoint(vUv-a)+samplePoint(vUv+b)+samplePoint(vUv-b));
  c+=.0625*(samplePoint(vUv+2.*a)+samplePoint(vUv-2.*a)+samplePoint(vUv+2.*b)+samplePoint(vUv-2.*b));
  float peak=max(max(c.r,c.b),c.g);
  if(threshold>0.)c*=smoothstep(.62,2.83,peak)*.47;
  gl_FragColor=vec4(min(c,vec3(7.)),1.);
}`

export function hdr(depth = true) {
  return new T.WebGLRenderTarget(1, 1, {
    type: T.HalfFloatType,
    minFilter: T.LinearFilter,
    magFilter: T.LinearFilter,
    depthBuffer: depth,
    stencilBuffer: false,
  })
}

function fx(fragmentShader: string, uniforms: Record<string, T.IUniform>) {
  return new T.ShaderMaterial({
    vertexShader: fullScreen,
    fragmentShader,
    uniforms,
    depthWrite: false,
    depthTest: false,
  })
}

export class Post {
  main = hdr()
  fog = hdr(false)
  ao = hdr(false)
  defocus = hdr(false)
  glows = [hdr(false), hdr(false), hdr(false)]
  look = {
    brightness: { value: 0.856 },
    chroma: { value: 0.11 },
    vignette: { value: 0.262 },
    hit: { value: 0 },
    fade: { value: 0 },
    focus: { value: 1 },
    aperture: { value: 0 },
    blur: { value: 0 },
    bars: { value: 0 },
    flash: { value: 0 },
    scatter: { value: 0.65 },
    clarity: { value: 0.124 },
    aoLevel: { value: 1 },
    shock: { value: 0 },
    rush: { value: 0 },
    cinema: { value: 0 },
  }
  private lens = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private quad: T.Mesh<T.BufferGeometry, T.ShaderMaterial>
  private volume: T.ShaderMaterial
  private occlusion: T.ShaderMaterial
  private inverseFov = new T.Vector4()
  private composite: T.ShaderMaterial
  private blur = fx(glow, {
    source: { value: null },
    radius: { value: new T.Vector2() },
    threshold: { value: 0 },
  })
  private inv = new T.Matrix4()
  private pixel = new T.Vector2()
  constructor(shared: Record<string, T.IUniform>, samples: number) {
    this.main.samples = samples
    this.main.depthTexture = new T.DepthTexture(1, 1, T.UnsignedIntType)
    const uniforms = {
      ...shared,
      ...this.look,
      depth: { value: this.main.depthTexture },
      source: { value: this.main.texture },
      soft: { value: this.defocus.texture },
      shafts: { value: this.fog.texture },
      contact: { value: this.ao.texture },
      pixel: { value: this.pixel },
      inverseVP: { value: this.inv },
      inverseFov: { value: this.inverseFov },
      bloom1: { value: this.glows[0].texture },
      bloom2: { value: this.glows[1].texture },
      bloom3: { value: this.glows[2].texture },
    }
    this.volume = fx(shafts, uniforms)
    this.occlusion = fx(contact, uniforms)
    this.composite = fx(composite, uniforms)
    if (samples > 1) this.composite.defines.MULTISAMPLED = 1
    const geo = new T.BufferGeometry()
    geo.setAttribute('position', new T.Float32BufferAttribute([-1, -1, 0, 3, -1, 0, -1, 3, 0], 3))
    this.quad = new T.Mesh(geo, this.composite)
    this.quad.frustumCulled = false
  }

  resize(w: number, h: number) {
    this.pixel.set(1 / w, 1 / h)
    this.main.setSize(w, h)
    this.fog.setSize(Math.ceil(w / 3), Math.ceil(h / 3))
    this.ao.setSize(Math.ceil(w / 2), Math.ceil(h / 2))
    this.defocus.setSize(Math.ceil(w / 3), Math.ceil(h / 3))
    this.glows.forEach((g, i) => g.setSize(Math.ceil(w / (2 << i)), Math.ceil(h / (2 << i))))
  }

  draw(
    r: T.WebGLRenderer,
    camera: T.PerspectiveCamera,
    near: T.PerspectiveCamera,
    output: T.WebGLRenderTarget | null,
  ) {
    this.inv.multiplyMatrices(camera.matrixWorld, camera.projectionMatrixInverse)
    const world = camera.projectionMatrixInverse.elements,
      rig = near.projectionMatrixInverse.elements
    this.inverseFov.set(world[0], world[5], rig[0], rig[5])
    const pass = (shader: T.ShaderMaterial, target: T.WebGLRenderTarget | null) => {
      this.quad.material = shader
      r.setRenderTarget(target)
      r.render(this.quad, this.lens)
    }
    pass(this.volume, this.fog)
    pass(this.occlusion, this.ao)
    if (this.look.aperture.value > 0 || this.look.blur.value > 0) {
      this.blur.uniforms.source.value = this.main.texture
      this.blur.uniforms.radius.value.set(1.335 / this.main.width, 1.335 / this.main.height)
      this.blur.uniforms.threshold.value = 0
      pass(this.blur, this.defocus)
    }
    let src = this.main
    for (const target of this.glows) {
      this.blur.uniforms.source.value = src.texture
      this.blur.uniforms.radius.value.set(1.12 / src.width, 1.12 / src.height)
      this.blur.uniforms.threshold.value = src === this.main ? 1 : 0
      pass(this.blur, target)
      src = target
    }
    pass(this.composite, output)
  }
}
