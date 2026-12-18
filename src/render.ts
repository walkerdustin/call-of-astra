import * as T from 'three'
import { touchDevice } from './input.ts'
import { gate, hinges, sun } from './shared.ts'
import { castMoving, SunMap } from './sun.ts'
import { Telemetry } from './telemetry.ts'
import type { Model, Textures } from './assets.ts'
import { hdr, Post } from './post.ts'
import vertexShader from './glsl/solid.vert?raw'
import fragmentShader from './glsl/solid.frag?raw'
import skyFrag from './glsl/sky.frag?raw'

const X = new T.Vector3(1, 0, 0),
  Y = new T.Vector3(0, 1, 0)
const center = new T.Vector3(0, 3.8, 3.6)
const vectors = (count: number) => Array.from({ length: count }, () => new T.Vector3())
export class Stage {
  renderer: T.WebGLRenderer
  world = new T.Scene()
  hands = new T.Scene()
  camera = new T.PerspectiveCamera(63, 1, 0.04, 160)
  nearCamera = new T.PerspectiveCamera(58, 1, 0.008, 3)
  post: Post
  private building = new SunMap(4096, 21.01, 79)
  readonly leaves: T.Group[] = []
  private intact!: T.Mesh
  private torn!: T.Mesh
  private movingCenter = new T.Vector3(0, 3.1, 0)
  private flying = new SunMap(2048, 12.6, 45, true)
  private rig = new SunMap(1024, 1.015, 3.8, true)
  private ventilators: { pivot: T.Group; axis: T.Vector3; rate: number }[] = []
  private receiver = new T.Group()
  private cube = new T.WebGLCubeRenderTarget(256, {
    type: T.HalfFloatType,
    generateMipmaps: true,
    minFilter: T.LinearMipMapLinearFilter,
  })
  private mirror = hdr()
  private reflectionCamera = new T.PerspectiveCamera()
  private face = new T.Vector3()
  private sky: T.Mesh
  private floor: T.Mesh
  private hangar: T.Group
  private size = new T.Vector2()
  private warm = false
  private scale = 1
  reflection = true
  telemetry = new Telemetry()
  shared = {
    screenHeight: { value: 1 },
    eye: { value: this.camera.position },
    cameraRight: { value: X.clone() },
    cameraUp: { value: Y.clone() },
    impulsePos: { value: vectors(4) },
    impulseColor: { value: vectors(4) },
    pods: { value: vectors(6).map(v => v.set(100, -10, 100)) },
    time: { value: 0 },
    pass: { value: 0 },
    optic: { value: 0 },
    environment: { value: 0.74 },
    mirrorLevel: { value: 1 },
    burn: { value: 1 },
    cooling: { value: 0 },
    contact: { value: new T.Vector4() },
    sunlight: { value: new T.Vector3(...sun).normalize() },
    lightVP: { value: this.building.vp },
    mirrorVP: { value: new T.Matrix4() },
    lightDepth: { value: this.building.depth },
    mirror: { value: null as T.Texture | null },
    probe: { value: null as T.Texture | null },
    patina: { value: null as T.Texture | null },
    aggregate: { value: null as T.Texture | null },
    markings: { value: null as T.Texture | null },
    mountain: { value: null as T.Texture | null },
    telemetry: { value: this.telemetry.texture },
  }
  constructor(canvas: HTMLCanvasElement, art: Textures, room: Model) {
    const renderer = (this.renderer = new T.WebGLRenderer({
      canvas,
      antialias: false,
      alpha: false,
      powerPreference: 'high-performance',
      stencil: false,
    }))
    if (!renderer.extensions.has('EXT_color_buffer_float'))
      throw Error(
        'This game needs WebGL 2 with floating-point render targets. Enable hardware acceleration in Chrome.',
      )
    renderer.autoClear = false
    renderer.info.autoReset = false
    renderer.setClearColor(0x000000, 1)
    const u = this.shared
    u.patina.value = art.noise
    u.aggregate.value = art.concrete
    u.markings.value = art.atlas
    u.mountain.value = art.mountain
    this.mirror.texture.minFilter = T.LinearMipmapLinearFilter
    this.mirror.texture.generateMipmaps = true
    const base = this.surface()
    const glass = this.surface('glass')
    this.hangar = new T.Group()
    this.hangar.name = 'Flight deck 07'
    for (const [name, geo] of Object.entries(room.parts)) {
      // The two replaceable sheets share the right-hand hinge and material.
      if (name === 'sealed' || name === 'ruptured') continue
      const m = new T.Mesh(geo, name === 'officeGlass' ? glass : base)
      m.name = name
      const leaf = hinges.findIndex(h => h.name === name)
      if (leaf !== -1) {
        const pivot = new T.Group()
        pivot.position.fromArray(room.meta.nodes[name])
        m.position.copy(pivot.position).negate()
        m.material = this.surface('door')
        const { angle, side } = hinges[leaf]
        m.material.uniforms.hinge = {
          value: new T.Vector4(side * gate.halfWidth, gate.z, Math.cos(angle), -Math.sin(angle)),
        }
        pivot.add(m)
        if (side > 0) {
          this.intact = new T.Mesh(room.parts.sealed, m.material)
          this.torn = new T.Mesh(room.parts.ruptured, m.material)
          this.intact.visible = false
          m.add(this.intact, this.torn)
        }
        castMoving(pivot)
        this.hangar.add(pivot)
        this.leaves[leaf] = pivot
      } else if (name.startsWith('fan') || name === 'dish') {
        // Geometry is baked in building coordinates. A pivot restores the
        // physical axle without repacking vertices or moving the grilles.
        const pivot = name === 'dish' ? this.receiver : new T.Group()
        pivot.position.fromArray(room.meta.nodes[name])
        m.position.copy(pivot.position).negate()
        pivot.add(m)
        this.hangar.add(pivot)
        if (name !== 'dish') {
          const axis = new T.Vector3(...room.meta.nodes[name + 'Axis']).sub(pivot.position)
          const rate = (2.51 + 0.297 * Math.sin(this.ventilators.length * 1.78)) / Math.sqrt(axis.length())
          this.ventilators.push({ pivot, axis: axis.normalize(), rate })
        }
      } else this.hangar.add(m)
    }
    this.floor = this.hangar.getObjectByName('floor') as T.Mesh
    this.world.add(this.hangar)
    this.sky = new T.Mesh(
      new T.SphereGeometry(88, 32, 18),
      new T.ShaderMaterial({
        vertexShader: `varying vec3 eyeRay;
      void main(){eyeRay=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);gl_Position.z=gl_Position.w;}`,
        fragmentShader: skyFrag,
        uniforms: u,
        side: T.BackSide,
        depthWrite: false,
      }),
    )
    this.sky.frustumCulled = false
    this.sky.renderOrder = 10
    this.world.add(this.sky)
    // Float attachments can have a lower MSAA limit than the default framebuffer.
    const gl = renderer.getContext() as WebGL2RenderingContext
    const sampleCounts = gl.getInternalformatParameter(
      gl.RENDERBUFFER,
      gl.RGBA16F,
      gl.SAMPLES,
    ) as Int32Array | null
    const samples = sampleCounts?.find(n => n <= 4 && n > 1) ?? 0
    this.post = new Post(u, samples, art.smoke)
    this.resize()
  }
  surface(type: 'world' | 'gun' | 'pod' | 'glass' | 'optic' | 'door' | 'prop' = 'world') {
    const transparent = type === 'glass' || type === 'optic'
    const moving = type === 'gun' || type === 'optic' ? this.rig : this.flying
    const uniforms = {
      ...this.shared,
      movingVP: { value: moving.vp },
      movingDepth: { value: moving.depth },
      damage: { value: 0 },
      charge: { value: 1 },
      lid: { value: 0 },
    }
    return new T.ShaderMaterial({
      vertexShader,
      fragmentShader,
      uniforms,
      transparent,
      depthWrite: !transparent,
      defines:
        type === 'pod'
          ? { POD: 1 }
          : type === 'gun' || type === 'optic'
            ? { FIRST_PERSON: 1 }
            : type === 'prop'
              ? { PROP: 1 }
              : type === 'door'
                ? { DOOR: 1 }
                : {},
    })
  }
  damageDoor(burn: number, heat = 0) {
    this.shared.burn.value = burn
    this.shared.cooling.value = heat
    this.intact.visible = burn < 0.1
    this.torn.visible = !this.intact.visible
  }
  resize(scale = this.scale) {
    this.scale = scale
    const w = innerWidth,
      h = innerHeight
    this.camera.aspect = this.nearCamera.aspect = w / h
    this.camera.updateProjectionMatrix()
    this.nearCamera.updateProjectionMatrix()
    // Phones have dense screens and a fraction of a desktop GPU's fill rate.
    const budget = touchDevice ? 1050000 : 2950000
    this.renderer.setPixelRatio(Math.min(devicePixelRatio, Math.sqrt(budget / (w * h))) * scale)
    this.renderer.setSize(w, h, false)
    this.renderer.getDrawingBufferSize(this.size)
    this.shared.screenHeight.value = this.size.y
    this.post.resize(this.size.x, this.size.y)
    this.mirror.setSize(Math.ceil(this.size.x * 0.412), Math.ceil(this.size.y * 0.412))
  }
  bakeLighting() {
    const r = this.renderer,
      u = this.shared
    const glass = this.hangar.getObjectByName('officeGlass')!
    glass.visible = false
    this.sky.visible = false
    for (const leaf of this.leaves) leaf.visible = false
    this.building.update(r, this.world, center)
    for (const leaf of this.leaves) leaf.visible = true
    this.flying.update(r, this.world, center)
    this.sky.visible = true
    glass.visible = true
    r.setRenderTarget(null)
    const capture = new T.CubeCamera(0.11, 160, this.cube)
    capture.position.set(0, 2.4, 1.42)
    u.pass.value = 2
    r.autoClear = true
    capture.update(r, this.world)
    r.autoClear = false
    u.pass.value = 0
    u.probe.value = this.cube.texture
    this.warm = true
  }
  private drawReflection() {
    const r = this.renderer,
      u = this.shared,
      c = this.reflectionCamera
    c.copy(this.camera, false)
    c.position.y *= -1
    this.camera.getWorldDirection(this.face).reflect(Y)
    c.up.copy(u.cameraUp.value).reflect(Y)
    c.lookAt(this.face.add(c.position))
    c.updateMatrixWorld()
    u.mirrorVP.value.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)
    u.pass.value = 1
    u.mirror.value = null
    this.floor.visible = false
    r.setRenderTarget(this.mirror)
    r.clear()
    r.render(this.world, c)
    this.floor.visible = true
    u.mirror.value = this.mirror.texture
    u.pass.value = 0
  }
  draw(t: number, output: T.WebGLRenderTarget | null = null) {
    if (!this.warm) this.bakeLighting()
    const r = this.renderer,
      u = this.shared
    r.info.reset()
    u.time.value = t
    for (const fan of this.ventilators) fan.pivot.quaternion.setFromAxisAngle(fan.axis, fan.rate * t)
    this.receiver.rotation.y = 0.56 * Math.sin(0.279 * t)
    this.movingCenter.z = T.MathUtils.clamp(this.camera.position.z - 7, 0, 13)
    this.flying.update(r, this.world, this.movingCenter)
    if (this.hands.visible) this.rig.update(r, this.hands, this.camera.position)
    this.camera.updateMatrixWorld()
    u.cameraRight.value.copy(X).applyQuaternion(this.camera.quaternion)
    u.cameraUp.value.copy(Y).applyQuaternion(this.camera.quaternion)
    u.mirrorLevel.value = +this.reflection
    if (this.reflection) this.drawReflection()
    r.setRenderTarget(this.post.main)
    r.clear()
    r.render(this.world, this.camera)
    if (this.hands.visible) {
      this.nearCamera.position.copy(this.camera.position)
      this.nearCamera.quaternion.copy(this.camera.quaternion)
      this.nearCamera.updateMatrixWorld()
      r.render(this.hands, this.nearCamera)
    }
    this.post.draw(r, this.camera, this.nearCamera, output)
  }
}
