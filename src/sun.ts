import * as T from 'three'
import { sun } from './shared.ts'

// Only named solid meshes opt into the moving pass. This keeps the large
// hangar, the lens, transparencies and particle systems out of per-frame draws.
export const movingLayer = 1
const direction = new T.Vector3(...sun).normalize()
const caster = new T.ShaderMaterial({
  vertexShader: `
    #include <morphtarget_pars_vertex>
    attribute vec4 finish;
    void main(){
      vec3 transformed=position;
      #include <morphtarget_vertex>
      gl_Position=projectionMatrix*modelViewMatrix*vec4(transformed,1.);
      if(finish.y==6.||finish.y==8.||finish.y==15.)gl_Position=vec4(0.,0.,3.,1.);
    }`,
  fragmentShader: 'void main(){gl_FragColor=vec4(1.);}',
  side: T.DoubleSide,
  colorWrite: false,
})

export function castMoving(object: T.Object3D) {
  object.traverse(node => {
    if (node instanceof T.Mesh) node.layers.enable(movingLayer)
  })
}

/** Keep one fixed projection for the building and two smaller moving maps.
 * The close-up rig needs millimetre detail that a room-sized map can't supply.
 */
export class SunMap {
  readonly depth: T.DepthTexture
  readonly vp = new T.Matrix4()
  private view: T.OrthographicCamera
  private target: T.WebGLRenderTarget
  private distance: number
  constructor(size: number, extent: number, depth: number, moving = false) {
    this.depth = new T.DepthTexture(size, size, T.UnsignedIntType)
    this.depth.minFilter = this.depth.magFilter = T.LinearFilter
    this.depth.compareFunction = T.LessEqualCompare
    this.target = new T.WebGLRenderTarget(size, size, { format: T.RedFormat, depthTexture: this.depth })
    this.view = new T.OrthographicCamera(-extent, extent, extent, -extent, 0.01, depth)
    this.distance = depth * 0.47
    if (moving) this.view.layers.set(movingLayer)
  }

  update(r: T.WebGLRenderer, scene: T.Scene, at: T.Vector3) {
    const c = this.view
    c.position.copy(at).addScaledVector(direction, this.distance)
    c.lookAt(at)
    c.updateMatrixWorld()
    this.vp.multiplyMatrices(c.projectionMatrix, c.matrixWorldInverse)
    scene.overrideMaterial = caster
    r.setRenderTarget(this.target)
    r.clear()
    r.render(scene, c)
    scene.overrideMaterial = null
    r.setRenderTarget(null)
  }
}
