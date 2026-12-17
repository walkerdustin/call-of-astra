import * as T from 'three'
import type { Stage } from './render.ts'
import type { Model } from './assets.ts'
import { capacity } from './shared.ts'
import { castMoving } from './sun.ts'
import type { Player } from './player.ts'
import { bell, ramp } from './math.ts'

const flatVertex = /* glsl */ `
varying vec2 vUv;
void main(){
  vUv=uv;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  gl_Position.z = gl_Position.z*.46-gl_Position.w*.54;
}`
function readout(screen: T.CanvasTexture) {
  return new T.ShaderMaterial({
    uniforms: { screen: { value: screen } },
    vertexShader: flatVertex,
    fragmentShader: `
    varying vec2 vUv;
    uniform sampler2D screen;
    void main(){
      vec4 c=texture2D(screen,vUv);
      gl_FragColor=vec4(c.rgb*c.rgb*2.166,1.);
    }`,
  })
}
function sight(stage: Stage) {
  return new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { optic: stage.shared.optic },
    vertexShader: flatVertex,
    fragmentShader: `
      uniform float optic;
      varying vec2 vUv;
      void main(){
        vec2 p=(vUv-.5)*2.;
        float d=length(p);
        float px=fwidth(d);
        float dotMask=1.-smoothstep(.049-px*.51,.049+px*.54,d);
        float rim=1.-smoothstep(.092,.092+px,d);
        float gap=min(abs(p.x),abs(p.y));
        float circle=(1.-smoothstep(.009,.009+px*.74,abs(d-.438)))*smoothstep(.084,.137,gap);
        float tick=(1.-smoothstep(.008,.008+px*.84,gap))*smoothstep(.527,.566,d)*(1.-smoothstep(.772,.841,d))*step(p.y,.1);
        float ink=max(circle,tick);
        float halo=exp(-d*d*52.);
        vec3 color=mix(vec3(.002,.012,.017),vec3(.113,2.38,2.88),ink);
        color+=vec3(.012,.068,.084)*halo+vec3(1.14,3.98,4.924)*dotMask;
        float alpha=max(max(ink*.881,dotMask),rim*.876+halo*.072);
        gl_FragColor=vec4(color,smoothstep(.72,.975,optic)*alpha);
      }`,
  })
}

export class Weapon {
  root = new T.Group()
  mount = new T.Group()
  parts: Record<string, T.Mesh> = {}
  tip = new T.Vector3()
  pulse = new T.Vector3()
  private display = document.createElement('canvas')
  private digits = new T.CanvasTexture(this.display)
  private shown = -1
  private wrist = new T.Group()
  readonly forearm = new T.Vector3()
  private elbow = new T.Vector3()
  private inverse = new T.Quaternion()
  private neutral = new T.Quaternion()
  constructor(stage: Stage, asset: Model) {
    const material = stage.surface('gun')
    for (const [name, geo] of Object.entries(asset.parts)) {
      const piece = new T.Mesh(geo, name === 'optic' ? stage.surface('optic') : material)
      if (name !== 'optic') castMoving(piece)
      piece.name = name
      this.parts[name] = piece
      this.root.add(piece)
    }
    const nodes = asset.meta.nodes
    this.wrist.position.fromArray(nodes.wrist)
    this.forearm.fromArray(nodes.elbow).sub(this.wrist.position).normalize()
    this.parts.sleeve.position.copy(this.wrist.position).negate()
    this.parts.support.add(this.wrist)
    this.wrist.add(this.parts.sleeve)
    this.pulse.fromArray(nodes.pulse)
    const dot = new T.Mesh(new T.PlaneGeometry(0.021, 0.021), sight(stage))
    dot.position.set(0, 0, -0.3)
    dot.renderOrder = 5
    this.mount.add(dot)
    this.display.width = 384
    this.display.height = 144
    this.digits.anisotropy = 4
    const screen = new T.Mesh(new T.PlaneGeometry(0.042, 0.016), readout(this.digits))
    screen.rotation.x = -0.728
    screen.position.fromArray(asset.meta.nodes.digits)
    this.root.add(screen)
    this.counter(capacity)
    this.mount.add(this.root)
    stage.hands.add(this.mount)
  }
  counter(value: number) {
    if (value === this.shown) return
    this.shown = value
    const g = this.display.getContext('2d')!
    g.fillStyle = '#061116'
    g.fillRect(0, 0, 384, 144)
    g.fillStyle = value > 8 ? '#bef6ff' : '#ff521b'
    g.font = 'bold 142px Consolas'
    g.textAlign = 'center'
    g.fillText(String(value).padStart(2, '0'), 135, 117)
    g.fillRect(244, 24, 3, 96)
    for (let i = 0; i < 5; i++) {
      g.fillStyle = value > (i * capacity) / 5 ? (value > 8 ? '#79eeff' : '#ff612d') : '#22434c'
      g.fillRect(267, 105 - i * 19, 79, 12)
    }
    this.digits.needsUpdate = true
  }
  pose(s: Stage, t: number, p: Player, equip = 1, intensity = 1) {
    this.mount.position.copy(s.camera.position)
    this.mount.quaternion.copy(s.camera.quaternion)
    const { aim, strafe, walking, stride, kick, twist, climb } = p
    const k = 1 - aim,
      relaxed = 1 - aim * 0.866
    const run = p.sprint * k
    const breath = Math.sin(1.997 * t + 0.765)
    const roll = Math.sin(stride)
    const rise = Math.cos(stride * 2 - 0.373) + 0.078 * Math.sin(stride + 0.14)
    const amp = walking * relaxed * intensity
    const fire = bell(p.muzzle, 0.079, 0.014)
    const drop = 1 - equip
    const a = aim * k * 4
    let x = 0.147 * k + (0.0088 + 0.018 * run) * roll * amp + 0.0021 * breath * k
    let y = -0.0528 * k - (0.0085 + 0.013 * run) * rise * amp + 0.00354 * breath * relaxed
    y += p.heel.value * 0.713 * amp
    let z = -0.36 + 0.052 * aim + 0.00415 * amp * Math.sin(stride * 2)
    let pitch = 0.055 * k - 0.013 * rise * amp - 0.019 * strafe * k + p.heel.value * 0.772 * amp
    let yaw = 0.153 * k + roll * 0.014 * amp
    let bank = -0.043 * k + 0.024 * roll * amp
    // The operator leans across the optical axis, with a small settling arc.
    x -= a * 0.011 + run * (0.105 - 0.015 * roll)
    y += a * 0.007 - run * (0.086 + 0.018 * Math.sin(stride))
    z -= a * 0.014 + run * 0.045
    yaw += run * 0.247 - a * 0.015
    pitch += a * 0.022 - run * (0.267 + 0.044 * rise)
    bank += 0.124 * a + run * (0.581 + 0.107 * roll)
    // The hand lags rapid turns. Only a small fraction reaches the sight picture.
    x -= (p.swayX * 0.285 + strafe * 0.0101) * relaxed
    y += (p.swayY * 0.242 - climb * 0.0043 - p.jumpSpring.value * 0.292) * relaxed
    yaw += p.swayX * 0.824 * relaxed
    pitch += (p.swayY * 0.73 + climb * 0.009 + p.jumpSpring.value * 0.74) * relaxed
    bank += (p.swayX * 0.63 + strafe * 0.058) * k
    // Short, critically timed camera impulse plus slower shoulder recovery.
    z += kick.value + fire * (0.0072 - 0.0037 * aim)
    y += kick.value * 0.063 + fire * 0.001
    pitch += kick.value * (1.79 - aim * 1.117) + 0.004 * fire
    yaw += twist.value * 0.59
    bank += twist.value * 0.77
    x += twist.value * 0.225
    let armFollow = 0.102 + 0.217 * amp + 0.152 * run
    if (p.inspect) {
      const seconds = p.inspect
      const lift = ramp(0, 0.429, seconds) * (1 - ramp(1.93, 2.48, seconds)) * p.inspectionWeight
      const turn = ramp(0.211, 1.219, seconds) * (1 - ramp(1.42, 2.066, seconds)) * p.inspectionWeight
      armFollow += lift * 0.691
      x -= 0.022 * lift + 0.014 * turn
      y += 0.043 * lift + 0.038 * turn
      z -= 0.099 * lift + 0.038 * turn
      yaw += 0.266 * lift + 0.284 * turn
      pitch += 0.136 * lift - 0.024 * turn
      bank -= 0.358 * lift + 0.072 * turn
    }
    const r = p.reload
    if (r > 0) {
      const lift = ramp(0, 0.313, r) * (1 - ramp(1.12, 1.52, r))
      armFollow += lift * 0.831
      const out = ramp(0.373, 0.662, r),
        back = ramp(0.741, 1.024, r)
      const release = bell(r, 0.44, 0.093),
        click = bell(r, 1.016, 0.052)
      x += 0.027 * lift + 0.018 * release - 0.019 * click
      y += 0.051 * lift - 0.026 * release + 0.021 * click
      z -= 0.079 * lift + 0.031 * release - 0.013 * click
      pitch += 0.125 * lift - 0.093 * release + 0.067 * click
      yaw += 0.145 * lift + 0.036 * (out - back)
      bank -= 0.811 * lift + 0.087 * click
    }
    x += 0.105 * drop
    y -= 0.341 * drop
    z += 0.051 * drop
    pitch -= 0.812 * drop
    yaw += 0.298 * drop
    bank += 0.154 * drop
    this.root.position.set(x, y, z)
    this.root.rotation.set(pitch, yaw, bank, 'YXZ')
    s.shared.optic.value = aim
    const fov = 55 - 8 * aim
    if (Math.abs(s.nearCamera.fov - fov) > 0.0001) {
      s.nearCamera.fov = fov
      s.nearCamera.updateProjectionMatrix()
    }
    this.parts.sled.position.z = kick.value * 0.517 + fire * 0.016
    this.cellPose(r)
    this.poseArm(armFollow)
    this.counter(p.ammo)
    this.root.updateWorldMatrix(true, false)
    this.tip.copy(this.pulse).applyMatrix4(this.root.matrixWorld)
  }
  private poseArm(weight: number) {
    // Solve the swinging cuff in the hand's local space. The fingers keep
    // contact with the prop, while the elbow follows the operator's shoulder.
    const hand = this.parts.support
    const direction = this.elbow
      .set(-0.269, -0.342, -0.213)
      .sub(this.root.position)
      .applyQuaternion(this.inverse.copy(this.root.quaternion).invert())
      .sub(hand.position)
      .applyQuaternion(this.inverse.copy(hand.quaternion).invert())
      .sub(this.wrist.position)
      .normalize()
    const rotation = this.wrist.quaternion.setFromUnitVectors(this.forearm, direction)
    const total = rotation.angleTo(this.neutral)
    rotation.slerp(this.neutral, 1 - Math.min(1, weight, 0.667 / Math.max(0.001, total)))
  }
  private cellPose(t: number) {
    const support = this.parts.support,
      cell = this.parts.cell
    const reach = ramp(0.062, 0.352, t) * (1 - ramp(1.091, 1.414, t))
    const exchange = ramp(0.369, 0.658, t) * (1 - ramp(0.734, 1.011, t))
    const pull =
      ramp(0.097, 0.226, t) * (1 - ramp(0.226, 0.352, t)) + ramp(1.084, 1.243, t) * (1 - ramp(1.243, 1.419, t))
    const slide = bell(t, 0.679, 0.152)
    cell.position.set(-exchange * 0.101, -exchange * 0.512, -exchange * 0.081)
    cell.rotation.set(0.16 * slide, 0.188 * slide, 0.06 * exchange)
    support.rotation.set(-reach * 0.158 + pull * 0.208, -reach * 0.082, reach * 0.176)
    support.position.set(-reach * 0.021 - 0.081 * pull, -0.17 * reach - 0.071 * pull, 0.141 * reach)
    support.position.add(cell.position)
  }
}
