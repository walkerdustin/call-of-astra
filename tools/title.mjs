// The last 150 frames of the trailer. The game wordmark and typefaces
// are rasterized at 4K once, then shaded with the room's wear maps.
import * as T from 'three'
import fragmentShader from './title.frag?raw'

function mark() {
  const page = document.createElement('canvas')
  const w = (page.width = 3840)
  const h = (page.height = 2160)
  const g = page.getContext('2d', { alpha: false })
  g.translate(w / 2, h / 2)
  g.fillStyle = '#ff0000'
  g.font = '700 795px Teko'
  g.letterSpacing = '-7px'
  const name = 'COLD START'
  const type = g.measureText(name)
  const scale = 2756 / type.width
  g.save()
  g.scale(scale, scale * 1.038)
  g.fillText(
    name,
    -type.width / 2,
    (type.actualBoundingBoxAscent - type.actualBoundingBoxDescent) * 0.5 + 70 / scale,
  )
  g.restore()
  g.save()
  g.translate(-294, -411)
  g.scale(1.7, 1.7)
  const brand = document.getElementById('brand')
  for (const [i, p] of [...brand.querySelectorAll('path')].entries()) {
    g.save()
    if (p.hasAttribute('transform')) g.translate(-5, 0)
    g.fillStyle = i === 0 ? '#0000ff' : '#00ff00'
    g.fill(new Path2D(p.getAttribute('d')), 'evenodd')
    g.restore()
  }
  g.restore()
  return new T.CanvasTexture(page)
}

export class EndTitle {
  constructor(game) {
    const s = game.stage
    s.resize(Math.max(1, Math.sqrt((innerWidth * innerHeight) / 2950000)) + 1e-8)
    this.renderer = s.renderer
    const uniforms = {
      ink: { value: mark() },
      noiseMap: s.shared.patina,
      stone: s.shared.aggregate,
      clock: (this.clock = { value: 0 }),
    }
    const screen = new T.ShaderMaterial({
      depthTest: false,
      depthWrite: false,
      uniforms,
      vertexShader: 'varying vec2 v; void main(){v=uv; gl_Position=vec4(position.xy,0.,1.);}',
      fragmentShader,
    })
    this.quad = new T.Mesh(new T.PlaneGeometry(2, 2), screen)
    this.quad.frustumCulled = false
    this.camera = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1)
  }

  draw(t) {
    this.clock.value = t
    this.renderer.setRenderTarget(null)
    this.renderer.render(this.quad, this.camera)
    return this.renderer.domElement
  }
}
