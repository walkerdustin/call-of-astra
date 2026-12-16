import * as T from 'three'
import { sun } from './shared.ts'
import type { Model, Textures } from './assets.ts'
import { hdr, Post } from './post.ts'
import vertexShader from './glsl/solid.vert?raw'
import fragmentShader from './glsl/solid.frag?raw'
import skyFrag from './glsl/sky.frag?raw'

const X = new T.Vector3(1,0,0), Y=new T.Vector3(0,1,0)
const center=new T.Vector3(0,3.8,0)
const vectors=(count:number)=>Array.from({length:count},()=>new T.Vector3())
const depthSize=4096
const shadowMaterial=new T.ShaderMaterial({
  vertexShader:`
    attribute vec4 finish;
    void main(){
      gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
      if(finish.y==6.||finish.y==8.||finish.y==15.)gl_Position=vec4(0.,0.,3.,1.);
    }`,
  fragmentShader:'void main(){gl_FragColor=vec4(1.);}',
  side:T.DoubleSide,colorWrite:false
})

export class Stage {
  renderer:T.WebGLRenderer
  world=new T.Scene()
  hands=new T.Scene()
  camera=new T.PerspectiveCamera(63,1,.04,160)
  nearCamera=new T.PerspectiveCamera(58,1,.008,3)
  post:Post
  private lightMap=new T.WebGLRenderTarget(depthSize,depthSize)
  private cube=new T.WebGLCubeRenderTarget(256,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipMapLinearFilter})
  private mirror=hdr()
  private reflectionCamera=new T.PerspectiveCamera()
  private face=new T.Vector3()
  private sky:T.Mesh
  private floor:T.Mesh
  private hangar:T.Group
  private size=new T.Vector2()
  private warm=false
  private scale=1
  reflection=true
  shared={
    screenHeight:{value:1},
    eye:{value:this.camera.position},cameraRight:{value:X.clone()},cameraUp:{value:Y.clone()},
    impulsePos:{value:vectors(4)},impulseColor:{value:vectors(4)},pods:{value:vectors(6).map(v=>v.set(100,-10,100))},
    time:{value:0},pass:{value:0},optic:{value:0},environment:{value:.74},mirrorLevel:{value:1},
    sunlight:{value:new T.Vector3(...sun).normalize()},
    lightVP:{value:new T.Matrix4()},mirrorVP:{value:new T.Matrix4()},
    lightDepth:{value:new T.DepthTexture(depthSize,depthSize,T.UnsignedIntType)},
    mirror:{value:null as T.Texture|null},probe:{value:null as T.Texture|null},
    patina:{value:null as T.Texture|null},aggregate:{value:null as T.Texture|null},
    markings:{value:null as T.Texture|null},mountain:{value:null as T.Texture|null}
  }
  constructor(canvas:HTMLCanvasElement,art:Textures,room:Model) {
    const renderer=this.renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'high-performance',stencil:false})
    if(!renderer.extensions.has('EXT_color_buffer_float'))throw Error('This game needs WebGL 2 with floating-point render targets. Enable hardware acceleration in Chrome.')
    renderer.autoClear=false
    renderer.info.autoReset=false
    renderer.setClearColor(0x000000,1)
    const u=this.shared
    u.patina.value=art.noise;u.aggregate.value=art.concrete
    u.markings.value=art.atlas;u.mountain.value=art.mountain
    u.lightDepth.value.minFilter=T.LinearFilter
    u.lightDepth.value.magFilter=T.LinearFilter
    u.lightDepth.value.compareFunction=T.LessEqualCompare
    this.lightMap.depthTexture=u.lightDepth.value
    this.mirror.texture.minFilter=T.LinearMipmapLinearFilter
    this.mirror.texture.generateMipmaps=true
    const base=this.surface()
    const glass=this.surface('glass')
    this.hangar=new T.Group()
    this.hangar.name='Flight deck 07'
    for(const [name,geo] of Object.entries(room.parts)){
      const m=new T.Mesh(geo,name==='officeGlass'?glass:base)
      m.name=name
      this.hangar.add(m)
    }
    this.floor=this.hangar.getObjectByName('floor') as T.Mesh
    this.world.add(this.hangar)
    this.sky=new T.Mesh(new T.SphereGeometry(88,32,18),new T.ShaderMaterial({
      vertexShader:`varying vec3 eyeRay;
      void main(){eyeRay=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);gl_Position.z=gl_Position.w;}`,
      fragmentShader:skyFrag,uniforms:u,side:T.BackSide,depthWrite:false
    }))
    this.sky.frustumCulled=false
    this.sky.renderOrder=10
    this.world.add(this.sky)
    this.post=new Post(u)
    this.resize()
  }
  surface(type:'world'|'gun'|'pod'|'glass'|'optic'='world') {
    const transparent=type==='glass'||type==='optic'
    const uniforms={...this.shared,damage:{value:0},charge:{value:1},lid:{value:0}}
    return new T.ShaderMaterial({
      vertexShader,fragmentShader,uniforms,transparent,depthWrite:!transparent,
      defines:type==='pod'?{POD:1}:type==='gun'||type==='optic'?{FIRST_PERSON:1}:{}
    })
  }
  resize(scale=this.scale) {
    this.scale=scale
    const w=innerWidth,h=innerHeight
    this.camera.aspect=this.nearCamera.aspect=w/h
    this.camera.updateProjectionMatrix()
    this.nearCamera.updateProjectionMatrix()
    this.renderer.setPixelRatio(Math.min(devicePixelRatio,Math.sqrt(2950000/(w*h)))*scale)
    this.renderer.setSize(w,h,false)
    this.renderer.getDrawingBufferSize(this.size)
    this.shared.screenHeight.value=this.size.y
    this.post.resize(this.size.x,this.size.y)
    this.mirror.setSize(Math.ceil(this.size.x*.412),Math.ceil(this.size.y*.412))
  }
  bakeLighting() {
    const r=this.renderer,u=this.shared
    const key=new T.OrthographicCamera(-18.65,18.65,18.65,-18.65,.3,79)
    key.position.copy(center).addScaledVector(u.sunlight.value,37)
    key.lookAt(center)
    key.updateMatrixWorld()
    u.lightVP.value.multiplyMatrices(key.projectionMatrix,key.matrixWorldInverse)
    const glass=this.hangar.getObjectByName('officeGlass')!
    glass.visible=false
    this.sky.visible=false
    this.world.overrideMaterial=shadowMaterial
    r.setRenderTarget(this.lightMap)
    r.clear()
    r.render(this.world,key)
    this.world.overrideMaterial=null
    this.sky.visible=true;glass.visible=true
    r.setRenderTarget(null)
    const capture=new T.CubeCamera(.11,160,this.cube)
    capture.position.set(0,2.4,1.42)
    u.pass.value=2
    r.autoClear=true
    capture.update(r,this.world)
    r.autoClear=false
    u.pass.value=0
    u.probe.value=this.cube.texture
    this.warm=true
  }
  private drawReflection(){
    const r=this.renderer,u=this.shared,c=this.reflectionCamera
    c.copy(this.camera,false)
    c.position.y*=-1
    this.camera.getWorldDirection(this.face).reflect(Y)
    c.up.copy(u.cameraUp.value).reflect(Y)
    c.lookAt(this.face.add(c.position))
    c.updateMatrixWorld()
    u.mirrorVP.value.multiplyMatrices(c.projectionMatrix,c.matrixWorldInverse)
    u.pass.value=1
    u.mirror.value=null
    this.floor.visible=false
    r.setRenderTarget(this.mirror)
    r.clear()
    r.render(this.world,c)
    this.floor.visible=true
    u.mirror.value=this.mirror.texture
    u.pass.value=0
  }
  draw(t:number,output:T.WebGLRenderTarget|null=null) {
    if(!this.warm)this.bakeLighting()
    const r=this.renderer, u=this.shared
    r.info.reset()
    u.time.value=t
    this.camera.updateMatrixWorld()
    u.cameraRight.value.copy(X).applyQuaternion(this.camera.quaternion)
    u.cameraUp.value.copy(Y).applyQuaternion(this.camera.quaternion)
    u.mirrorLevel.value=+this.reflection
    if(this.reflection)this.drawReflection()
    r.setRenderTarget(this.post.main)
    r.clear()
    r.render(this.world,this.camera)
    if(this.hands.visible){
      this.nearCamera.position.copy(this.camera.position)
      this.nearCamera.quaternion.copy(this.camera.quaternion)
      this.nearCamera.updateMatrixWorld()
      r.render(this.hands,this.nearCamera)
    }
    this.post.draw(r,this.camera,this.nearCamera,output)
  }
}
