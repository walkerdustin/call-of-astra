import * as T from 'three'
import type { Stage } from './render.ts'
import type { Model } from './assets.ts'
import { capacity } from './shared.ts'
import { castMoving } from './sun.ts'
import type { Player } from './player.ts'
import { bell, ramp } from './math.ts'

const flatVertex=/* glsl */`
varying vec2 vUv;
void main(){
  vUv=uv;
  gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  gl_Position.z = gl_Position.z*.46-gl_Position.w*.54;
}`
function readout(screen:T.CanvasTexture) {
  return new T.ShaderMaterial({
    uniforms:{screen:{value:screen}},
    vertexShader:flatVertex,
    fragmentShader:`
    varying vec2 vUv;
    uniform sampler2D screen;
    void main(){
      vec4 c=texture2D(screen,vUv);
      gl_FragColor=vec4(c.rgb*c.rgb*2.166,1.);
    }`
  })
}
function sight(stage:Stage){
  return new T.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{optic:stage.shared.optic},vertexShader:flatVertex,
    fragmentShader:`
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
      }`
  })
}

export class Weapon {
  root=new T.Group()
  mount=new T.Group()
  parts:Record<string,T.Mesh>={}
  tip=new T.Vector3()
  pulse=new T.Vector3()
  private display=document.createElement('canvas')
  private digits=new T.CanvasTexture(this.display)
  private shown=-1
  private wrist=new T.Group()
  private forearm=new T.Vector3()
  private elbow=new T.Vector3()
  private inverse=new T.Quaternion()
  private neutral=new T.Quaternion()
  constructor(stage:Stage,asset:Model){
    const material=stage.surface('gun')
    for(const [name,geo] of Object.entries(asset.parts)){
      const piece=new T.Mesh(geo,name==='optic'?stage.surface('optic'):material)
      if(name!=='optic')castMoving(piece)
      piece.name=name
      this.parts[name]=piece
      this.root.add(piece)
    }
    const nodes=asset.meta.nodes
    this.wrist.position.fromArray(nodes.wrist)
    this.forearm.fromArray(nodes.elbow).sub(this.wrist.position).normalize()
    this.parts.sleeve.position.copy(this.wrist.position).negate()
    this.parts.support.add(this.wrist)
    this.wrist.add(this.parts.sleeve)
    this.pulse.fromArray(nodes.pulse)
    const dot=new T.Mesh(new T.PlaneGeometry(.021,.021),sight(stage))
    dot.position.set(0,0,-.3);dot.renderOrder=5
    this.mount.add(dot)
    this.display.width=384;this.display.height=144
    this.digits.anisotropy=4
    const screen=new T.Mesh(new T.PlaneGeometry(.042,.016),readout(this.digits))
    screen.rotation.x=-.728
    screen.position.fromArray(asset.meta.nodes.digits)
    this.root.add(screen)
    this.counter(capacity)
    this.mount.add(this.root)
    stage.hands.add(this.mount)
  }
  counter(value:number){
    if(value===this.shown)return
    this.shown=value
    const g=this.display.getContext('2d')!
    g.fillStyle='#061116';g.fillRect(0,0,384,144)
    g.fillStyle=value>8?'#bef6ff':'#ff521b'
    g.font='bold 142px Consolas';g.textAlign='center'
    g.fillText(String(value).padStart(2,'0'),135,117)
    g.fillRect(244,24,3,96)
    for(let i=0;i<5;i++){
      g.fillStyle=value>i*capacity/5?value>8?'#79eeff':'#ff612d':'#22434c'
      g.fillRect(267,105-i*19,79,12)
    }
    this.digits.needsUpdate=true
  }
  pose(s:Stage,t:number,p:Player,equip=1,intensity=1){
    this.mount.position.copy(s.camera.position)
    this.mount.quaternion.copy(s.camera.quaternion)
    const {aim,strafe,walking,stride,kick,twist,climb}=p
    const k=1-aim, relaxed=1-aim*.866
    const run=p.sprint*k
    const breath=Math.sin(1.997*t+.765)
    const roll=Math.sin(stride)
    const rise=Math.cos(stride*2-.373)+.078*Math.sin(stride+.14)
    const amp=walking*relaxed*intensity
    const fire=bell(p.muzzle,.079,.014)
    const drop=1-equip
    const a=aim*k*4
    let x=.147*k+(.0088+.018*run)*roll*amp+.0021*breath*k
    let y=-.0528*k-(.0085+.013*run)*rise*amp+.00354*breath*relaxed
    y+=p.heel.value*.713*amp
    let z=-.36+.052*aim+.00415*amp*Math.sin(stride*2)
    let pitch=.055*k-.013*rise*amp-.019*strafe*k+p.heel.value*.772*amp
    let yaw=.153*k+roll*.014*amp
    let bank=-.043*k+.024*roll*amp
    // The operator leans across the optical axis, with a small settling arc.
    x-=a*.011+run*(.105-.015*roll)
    y+=a*.007-run*(.086+.018*Math.sin(stride))
    z-=a*.014+run*.045
    yaw+=run*.247-a*.015
    pitch+=a*.022-run*(.267+.044*rise)
    bank+=.124*a+run*(.581+.107*roll)
    // The hand lags rapid turns. Only a small fraction reaches the sight picture.
    x-=(p.swayX*.285+strafe*.0101)*relaxed
    y+=(p.swayY*.242-climb*.0043-p.jumpSpring.value*.292)*relaxed
    yaw+=p.swayX*.824*relaxed
    pitch+=(p.swayY*.73+climb*.009+p.jumpSpring.value*.74)*relaxed
    bank+=(p.swayX*.63+strafe*.058)*k
    // Short, critically timed camera impulse plus slower shoulder recovery.
    z+=kick.value+fire*(.0072-.0037*aim)
    y+=kick.value*.063+fire*.001
    pitch+=kick.value*(1.79-aim*1.117)+.004*fire
    yaw+=twist.value*.59
    bank+=twist.value*.77
    x+=twist.value*.225
    let armFollow=.102+.217*amp+.152*run
    if(p.inspect){
      const seconds=p.inspect
      const lift=ramp(0,.429,seconds)*(1-ramp(1.93,2.48,seconds))*p.inspectionWeight
      const turn=ramp(.211,1.219,seconds)*(1-ramp(1.42,2.066,seconds))*p.inspectionWeight
      armFollow+=lift*.691
      x-=.022*lift+.014*turn
      y+=.043*lift+.038*turn
      z-=.099*lift+.038*turn
      yaw+=.266*lift+.284*turn
      pitch+=.136*lift-.024*turn
      bank-=.358*lift+.072*turn
    }
    const r=p.reload
    if(r>0){
      const lift=ramp(0,.313,r)*(1-ramp(1.12,1.52,r))
      armFollow+=lift*.831
      const out=ramp(.373,.662,r),back=ramp(.741,1.024,r)
      const release=bell(r,.44,.093),click=bell(r,1.016,.052)
      x+=.027*lift+.018*release-.019*click
      y+=.051*lift-.026*release+.021*click
      z-=.079*lift+.031*release-.013*click
      pitch+=.125*lift-.093*release+.067*click
      yaw+=.145*lift+.036*(out-back)
      bank-=.811*lift+.087*click
    }
    x+=.105*drop
    y-=.341*drop
    z+=.051*drop
    pitch-=.812*drop
    yaw+=.298*drop
    bank+=.154*drop
    this.root.position.set(x,y,z)
    this.root.rotation.set(pitch,yaw,bank,'YXZ')
    s.shared.optic.value=aim
    const fov=55-8*aim
    if(Math.abs(s.nearCamera.fov-fov)>.0001){
      s.nearCamera.fov=fov
      s.nearCamera.updateProjectionMatrix()
    }
    this.parts.sled.position.z=kick.value*.517+fire*.016
    this.cellPose(r)
    this.poseArm(armFollow)
    this.counter(p.ammo)
    this.root.updateWorldMatrix(true,false)
    this.tip.copy(this.pulse).applyMatrix4(this.root.matrixWorld)
  }
  private poseArm(weight:number){
    // Solve the swinging cuff in the hand's local space. The fingers keep
    // contact with the prop, while the elbow follows the operator's shoulder.
    const hand=this.parts.support
    const direction=this.elbow.set(-.269,-.342,-.213)
      .sub(this.root.position).applyQuaternion(this.inverse.copy(this.root.quaternion).invert())
      .sub(hand.position).applyQuaternion(this.inverse.copy(hand.quaternion).invert())
      .sub(this.wrist.position).normalize()
    const rotation=this.wrist.quaternion.setFromUnitVectors(this.forearm,direction)
    const total=rotation.angleTo(this.neutral)
    rotation.slerp(this.neutral,1-Math.min(1,weight,.667/Math.max(.001,total)))
  }
  private cellPose(t:number){
    const support=this.parts.support, cell=this.parts.cell
    const reach=ramp(.062,.352,t)*(1-ramp(1.091,1.414,t))
    const exchange=ramp(.369,.658,t)*(1-ramp(.734,1.011,t))
    const pull=ramp(.097,.226,t)*(1-ramp(.226,.352,t))+ramp(1.084,1.243,t)*(1-ramp(1.243,1.419,t))
    const slide=bell(t,.679,.152)
    cell.position.set(-exchange*.101,-exchange*.512,-exchange*.081)
    cell.rotation.set(.16*slide,.188*slide,.06*exchange)
    support.rotation.set(-reach*.158+pull*.208,-reach*.082,reach*.176)
    support.position.set(-reach*.021-.081*pull,-.17*reach-.071*pull,.141*reach)
    support.position.add(cell.position)
  }
}
