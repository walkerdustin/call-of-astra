import * as T from 'three'
import type { Model } from './assets.ts'
import type { Stage } from './render.ts'
import { castMoving } from './sun.ts'

function pivot(parent: T.Object3D, center: T.Vector3, mesh: T.Mesh) {
  const node = new T.Group()
  node.position.copy(center)
  mesh.position.copy(center).negate()
  node.add(mesh)
  parent.add(node)
  return node
}

export class Vesper {
  root = new T.Group()
  eye = new T.Vector3()
  private body: T.ShaderMaterial
  private lens: T.Mesh
  private ring: T.Mesh
  private iris = new T.Group()
  private blades: T.Mesh[] = []
  private shutter: T.ShaderMaterial
  private wings: { wing: T.Group; fan: T.Group; normal: T.Vector3; sign: number }[] = []
  constructor(stage: Stage, model: Model) {
    this.body = stage.surface('pod')
    this.shutter = stage.surface('pod')
    this.shutter.defines.SHUTTER = 1
    const { parts, meta } = model
    const node = (name: string) => new T.Vector3(...meta.nodes[name])
    this.eye.copy(node('eye'))
    this.lens = new T.Mesh(parts.core, this.body)
    this.ring = new T.Mesh(parts.focus, this.body)
    this.root.add(new T.Mesh(parts.vesper, this.body), this.lens, this.ring, this.iris)
    for (let i = 0; i < 8; i++) {
      const carrier = new T.Group(),
        blade = new T.Mesh(parts.blade, this.shutter)
      carrier.rotation.z = (i * Math.PI) / 4
      carrier.add(blade)
      this.iris.add(carrier)
      this.blades.push(blade)
    }
    for (const name of ['port', 'starboard']) {
      const sign = name === 'port' ? -1 : 1
      const center = node(name)
      const wing = pivot(this.root, center, new T.Mesh(parts[name], this.body))
      const fan = pivot(wing, node(name + 'Fan'), new T.Mesh(parts[name + 'Fan'], this.body))
      fan.position.sub(center)
      const normal = new T.Vector3(0, 1, 0).applyEuler(new T.Euler(0.213, 0, sign * 0.138, 'ZXY'))
      this.wings.push({ wing, fan, normal, sign })
    }
    castMoving(this.root)
    stage.world.add(this.root)
  }
  animate(t: number, power = 1, open = 1, fold = 0, flash = 0, bank = 0) {
    this.body.uniforms.charge.value = power
    this.body.uniforms.damage.value = flash
    this.shutter.uniforms.lid.value = 1 - open
    this.iris.visible = open < 0.989
    this.iris.rotation.z = open * 0.476
    for (const blade of this.blades) blade.position.x = -0.13 * (1 - open)
    this.ring.rotation.z = 0.94 * t + open * 2.43
    for (const { wing, fan, normal, sign } of this.wings) {
      wing.rotation.set(
        0.053 * Math.sin(t * 5.73) + fold * 0.92,
        sign * (fold * 1.082 + bank * 0.242),
        sign * (fold * 0.59 + 0.075 * Math.sin(t * 6.23)) + bank,
        'ZYX',
      )
      fan.quaternion.setFromAxisAngle(normal, t * sign * 33.59)
    }
  }
}
