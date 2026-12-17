import * as T from 'three'
import composite from './glsl/composite.frag?raw'
import shafts from './glsl/shafts.frag?raw'
import contact from './glsl/contact.frag?raw'
import billow from './glsl/billow.frag?raw'
import { random } from './math.ts'

function eddies() {
  const rng = random(6681)
  const bytes = new Uint8Array(32 * 32 * 32 * 4)
  for (let i = 0; i < bytes.length; i++) bytes[i] = rng() * 256
  const t = new T.Data3DTexture(bytes, 32, 32, 32)
  t.minFilter = t.magFilter = T.LinearFilter
  t.wrapS = t.wrapT = t.wrapR = T.RepeatWrapping
  t.needsUpdate = true
  return t
}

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
  private cloud = hdr(false)
  private lit = hdr(false)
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
    plumeAge: { value: -1 },
    rush: { value: 0 },
    cinema: { value: 0 },
  }
  private lens = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  private quad: T.Mesh<T.BufferGeometry, T.ShaderMaterial>
  private volume: T.ShaderMaterial
  private smoke: T.ShaderMaterial
  private merge: T.ShaderMaterial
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
  constructor(shared: Record<string, T.IUniform>, samples: number, smoke: T.Data3DTexture) {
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
    this.smoke = fx(billow, { ...uniforms, billow: { value: smoke }, grain: { value: eddies() } })
    this.merge = fx(
      `
      varying vec2 vUv;
      uniform sampler2D source;
      uniform sampler2D cloud;
      void main(){
        vec3 base=texture2D(source,vUv).rgb;
        vec4 f=texture2D(cloud,vUv);
        float spark=smoothstep(1.46,5.63,base.r)*.83;
        gl_FragColor=vec4(base*(1.-f.a*(1.-spark))+f.rgb,1.);
      }`,
      { source: { value: this.main.texture }, cloud: { value: this.cloud.texture } },
    )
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
    this.cloud.setSize(Math.ceil(w * 0.406), Math.ceil(h * 0.406))
    this.lit.setSize(w, h)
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
    let scene = this.main
    if (this.look.plumeAge.value >= 0 && this.look.plumeAge.value < 2.6) {
      pass(this.smoke, this.cloud)
      pass(this.merge, this.lit)
      scene = this.lit
    }
    this.composite.uniforms.source.value = scene.texture
    if (this.look.aperture.value > 0 || this.look.blur.value > 0) {
      this.blur.uniforms.source.value = scene.texture
      this.blur.uniforms.radius.value.set(1.335 / this.main.width, 1.335 / this.main.height)
      this.blur.uniforms.threshold.value = 0
      pass(this.blur, this.defocus)
    }
    let src = scene
    for (const target of this.glows) {
      this.blur.uniforms.source.value = src.texture
      this.blur.uniforms.radius.value.set(1.12 / src.width, 1.12 / src.height)
      this.blur.uniforms.threshold.value = src === scene ? 1 : 0
      pass(this.blur, target)
      src = target
    }
    pass(this.composite, output)
  }
}
