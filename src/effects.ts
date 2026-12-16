import * as T from 'three'
import { Billboards } from './billboards.ts'
import { Wreckage } from './wreckage.ts'
import type { Stage } from './render.ts'
import type { Contact } from './drill.ts'
import type { Vesper } from './vesper.ts'
import type { Model } from './assets.ts'
import { clamp, random, ramp } from './math.ts'

const v=new T.Vector3(),w=new T.Vector3(),q=new T.Vector3(),axis=new T.Vector3(0,0,1)
const dummy=new T.Object3D()
const maxChips=126,maxMarks=76

type Flake={p:T.Vector3,v:T.Vector3,start:number,life:number,size:number,index:number,kind:'spark'|'chip'|'plume'|'fire'}
type Blast={p:T.Vector3,t:number,size:number}
type Trace={start:T.Vector3,end:T.Vector3,t:number,ads:number}

function debris(s:Stage){
  const m=new T.ShaderMaterial({
    uniforms:s.shared,
    vertexShader:`
    varying vec3 pigment;
    uniform vec3 sunlight;
    uniform vec3 eye;
    void main(){
      vec4 world=instanceMatrix*vec4(position,1.);
      vec3 n=normalize(mat3(instanceMatrix)*normal);
      vec3 view=normalize(eye-world.xyz);
      vec3 H=normalize(view+sunlight);
      vec3 edge=vec3(.69,.66,.59)*(1.-abs(normal.z));
      float fresnel=pow(1.-clamp(dot(n,view),0.,1.),4.);
      float shine=pow(max(0.,dot(H,n)),15.);
      vec3 base=mix(instanceColor,edge,.49*(1.-abs(normal.z)));
      pigment=base*(vec3(.21,.291,.36)+vec3(2.42,2.1,1.82)*max(0.,dot(n,sunlight)));
      pigment+=vec3(.59,.79,1.)*(.018+fresnel*.339+shine*1.911);
      gl_Position=projectionMatrix*viewMatrix*world;
    }`,
    fragmentShader:`varying vec3 pigment;
    void main(){gl_FragColor=vec4(pigment,1.);}`
  })
  // Thin torn laminate, with a folded corner to catch the back light.
  const contour=new T.Shape()
  contour.moveTo(-.61,.326)
  for(const [x,y] of [[-.36,-.411],[.007,-.514],[.482,-.19],[.449,.102],[.611,.304],[.032,.511],[-.27,.316]])contour.lineTo(x,y)
  contour.closePath()
  const g=new T.ExtrudeGeometry(contour,{depth:.116,bevelSegments:1,bevelSize:.036,bevelThickness:.045})
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const x=p.getX(i)
    p.setZ(i,p.getZ(i)+.62*Math.max(0,x-.171)-.074)
  }
  g.computeVertexNormals()
  const chips=new T.InstancedMesh(g,m,maxChips)
  const colors=[0xd4cfc1,0x353942,0xc3360c,0x22262b,0x75797c,0x15191e]
  for(let i=0;i<maxChips;i++)chips.setColorAt(i,new T.Color(colors[i%colors.length]))
  chips.count=0;chips.frustumCulled=false
  chips.instanceMatrix.setUsage(T.DynamicDrawUsage)
  return chips
}
function impacts(stage:Stage){
  const m=new T.ShaderMaterial({
    vertexShader:`
      varying vec2 vUV;
      void main(){
        vUV=uv*2.-1.;
        gl_Position=projectionMatrix*viewMatrix*instanceMatrix*vec4(position,1.);
      }`,
    fragmentShader:`
      varying vec2 vUV;
      uniform sampler2D patina;
      void main(){
        vec3 noise=texture2D(patina,vUV*.5).rgb;
        float d=length(vUV)+.23*(noise.g-.5)+.28*(noise.b-.3);
        float mask=1.-smoothstep(.228,.81,d);
        vec3 color=mix(vec3(.006,.01,.014),vec3(.243,.259,.26),smoothstep(.19,.328,d));
        color*=.53+.67*noise.r;
        color+=max(0.,1.-d*6.)*vec3(.24,.041,.002);
        gl_FragColor=vec4(color,mask);
      }`,
    uniforms:stage.shared,transparent:true,depthWrite:false,polygonOffset:true,polygonOffsetFactor:-1,polygonOffsetUnits:-1
  })
  const marks=new T.InstancedMesh(new T.PlaneGeometry(1,1),m,maxMarks)
  marks.instanceMatrix.setUsage(T.DynamicDrawUsage)
  marks.count=0;marks.frustumCulled=false
  return marks
}

function snow(stage:Stage){
  const material=new T.ShaderMaterial({
    uniforms:stage.shared,
    vertexShader:`
      uniform float time;
      uniform mat4 lightVP;
      varying vec3 shadowCoord;
      uniform float screenHeight;
      attribute float seed;
      varying float glint;
      void main(){
        vec3 p=position;
        p.x=mod(p.x+time*(.325+seed*.471),20.)-10.;
        p.z+=.205*cos(seed*74.+time*.454)+.091*sin(time*1.52+position.y*4.);
        p.y=mod(p.y-time*(.157+seed*.068),9.);
        shadowCoord=(lightVP*vec4(p,1.)).xyz*.5+.5;
        vec4 mv=viewMatrix*vec4(p,1.);
        gl_Position=projectionMatrix*mv;
        float fade=smoothstep(.35,2.1,-mv.z)*(1.-smoothstep(14.,25.,-mv.z));
        gl_PointSize=clamp(screenHeight*.014/(-mv.z+.001)*(seed+.61),1.,10.);
        glint=fade*(.73+.27*cos(seed*72.+time*2.7));
      }`,
    fragmentShader:`
      varying float glint;
      varying vec3 shadowCoord;
      uniform highp sampler2DShadow lightDepth;
      void main(){
        float sun=texture(lightDepth,shadowCoord);
        vec2 p=gl_PointCoord*2.-1.;
        float f=max(0.,1.-dot(p,p));
        gl_FragColor=vec4(vec3(.744,.922,1.061),f*f*glint*(.071+sun*.75));
      }`,transparent:true,blending:T.AdditiveBlending,depthWrite:false
  })
  const g=new T.BufferGeometry(),rng=random(159)
  const count=2321
  const p=new Float32Array(count*3),size=new Float32Array(count)
  for(let i=0;i<count;i++){
    p[3*i]=rng()*20;p[3*i+1]=rng()*9;p[3*i+2]=rng()*27-13.5;size[i]=rng()
  }
  g.setAttribute('position',new T.BufferAttribute(p,3))
  g.setAttribute('seed',new T.BufferAttribute(size,1))
  const points=new T.Points(g,material)
  points.frustumCulled=false
  points.renderOrder=16
  stage.world.add(points)
}

export class Effects {
  batch:Billboards
  wreckage:Wreckage
  private stage:Stage
  private marks:T.InstancedMesh
  private chips:ReturnType<typeof debris>
  private markIndex=0
  private rng=random(12)
  private bits:Flake[]=[]
  private blasts:Blast[]=[]
  private traces:Trace[]=[]
  private lamps:{p:T.Vector3,c:T.Color,w:number,a:number}[]
  constructor(s:Stage,room:Model,drone:Model) {
    this.stage=s
    this.wreckage=new Wreckage(s,drone)
    this.chips=debris(s)
    this.batch=new Billboards(s)
    this.marks=impacts(s)
    s.world.add(this.marks,this.chips)
    this.lamps=room.meta.sprites.map(f=>({p:new T.Vector3(...f.pos),c:new T.Color(f.color),w:f.size,a:f.power}))
    snow(s)
  }
  reset(){
    this.rng=random(12)
    this.wreckage.reset()
    this.bits.length=this.blasts.length=this.traces.length=0
    this.chips.count=this.marks.count=this.markIndex=0
    this.batch.begin();this.batch.finish()
    for(const c of this.stage.shared.impulseColor.value)c.setScalar(0)
    for(const p of this.stage.shared.pods.value)p.setScalar(100)
  }
  pulse(t:number,tip:T.Vector3,ads:number,end:T.Vector3){
    const s=this.stage,eye=s.camera.position
    // Convert the viewmodel position to the scene frustum, preserving its screen projection.
    const tipView=tip.clone().sub(eye).applyQuaternion(s.camera.quaternion.clone().invert())
    const ratio=Math.tan(s.camera.fov*Math.PI/360)/Math.tan(s.nearCamera.fov*Math.PI/360)
    tipView.x*=ratio;tipView.y*=ratio
    const start=tipView.applyQuaternion(s.camera.quaternion).add(eye)
    this.traces.push({start,end:end.clone(),t,ads})
    for(let i=0;i<2;i++){
      const vv=w.set(this.rng()*.2,.494+this.rng()*.6,-.31).applyQuaternion(s.camera.quaternion)
      this.seed(start,vv,t,.183+this.rng()*.11,.12+this.rng()*.114,'plume')
    }
  }
  shot(t:number,tip:T.Vector3,ads:number,hit:Contact){
    this.pulse(t,tip,ads,hit.point)
    const eye=this.stage.camera.position
    if(hit.drone){
      if(hit.killed)this.explode(t,hit.drone.pod,hit.core?1.12:.929)
      else this.ricochet(t,hit.point,hit.normal,.67)
    }else if(hit.point.distanceTo(eye)<39){
      this.ricochet(t,hit.point,hit.normal,.33)
      dummy.position.copy(hit.point).addScaledVector(hit.normal,.0043)
      dummy.quaternion.setFromUnitVectors(axis,hit.normal)
      dummy.rotateZ(this.rng()*6.28)
      dummy.scale.setScalar(.142+this.rng()*.042)
      dummy.updateMatrix()
      this.marks.setMatrixAt(this.markIndex,dummy.matrix)
      this.markIndex=(this.markIndex+1)%maxMarks
      this.marks.count=Math.min(this.marks.count+1,maxMarks)
      this.marks.instanceMatrix.needsUpdate=true
    }
  }
  private seed(p:T.Vector3,vel:T.Vector3,t:number,life:number,size:number,kind:Flake['kind']){
    this.bits.push({p:p.clone(),v:vel.clone(),start:t,life,size,index:this.rng()*100,kind})
  }
  ricochet(t:number,p:T.Vector3,n:T.Vector3,size=1,spray=false){
    this.blasts.push({p:p.clone().addScaledVector(n,.043),t,size:size*(spray?.151:.318)})
    for(let i=0;i<Math.round(36*size);i++){
      this.direction(v).addScaledVector(n,1.16).multiplyScalar((2+this.rng()*5.156)*Math.sqrt(size)*(spray?.671:1))
      this.seed(p,v,t,.116+this.rng()*.323,(.013+this.rng()*.017)*(spray?.417:1),'spark')
    }
    for(let i=0;i<3;i++){
      this.direction(v).add(n).multiplyScalar(.717)
      this.seed(p,v,t,.288+this.rng()*.391,.21+this.rng()*.578,'plume')
    }
  }
  private direction(out:T.Vector3) {
    const y=this.rng()*2-1,a=this.rng()*6.283185,k=Math.sqrt(1-y*y)
    return out.set(Math.cos(a)*k,y,Math.sin(a)*k)
  }
  explode(t:number,pod:Vesper,size=1){
    const p=pod.root.position
    this.wreckage.release(pod,t)
    const r=this.rng
    this.blasts.push({p:p.clone(),t,size})
    for(let i=0;i<121;i++){
      this.direction(v).multiplyScalar((1.788+Math.pow(r(),1.72)*17.562)*size)
      v.y+=.263
      this.seed(p,v,t+r()*.041,.158+r()*.67,.012+r()*.051,'spark')
    }
    for(let i=0;i<39;i++){
      this.direction(v).multiplyScalar((1.346+r()*6.911)*size)
      v.y+=1.46
      w.copy(p).addScaledVector(v,.036)
      this.seed(w,v,t,.619+r()*1.14,(.039+r()**3*.202)*size,'chip')
    }
    for(let i=0;i<24;i++){
      this.direction(v).multiplyScalar((.76+r()*1.99)*size)
      v.y+=i%2?.387:.826
      w.copy(p).addScaledVector(v,.096)
      this.seed(w,v,t,.346+r()*.933,(.881+r()*1.131)*size,'plume')
      this.seed(w,v,t+r()*.031,.115+r()*.267,(.373+r()*.847)*size,'fire')
    }
  }
  private lamp(i:number,p:T.Vector3,r:number,g:number,b:number){
    const u=this.stage.shared
    u.impulsePos.value[i].copy(p)
    u.impulseColor.value[i].set(r,g,b)
  }
  begin(t:number){
    const s=this.stage
    this.batch.begin()
    for(const c of s.shared.impulseColor.value)c.setScalar(0)
    for(const p of s.shared.pods.value)p.setScalar(100)
    for(const {p,c,w,a} of this.lamps){
      const f=a*(.8+.2*Math.sin(t*5+p.x))
      this.batch.add(p,w,w,0,c.r,c.g,c.b,f)
    }
    for(const sign of [-1,1])for(let i=0;i<9;i++){
      const f=(t*.146+i*.117)%1
      const x=sign*(7.8-.84*f)+Math.sin(7*f)*.428
      v.set(x,.22+f*2.935,-9.61+f*1.238)
      const size=.61+3.731*f
      this.batch.add(v,size,size,3,.399,.536,.616,.15*Math.sin(f*Math.PI),i-f*1.358)
    }
  }
  drone(pod:Vesper,index:number,power=1,hero=false){
    if(!pod.root.visible)return
    const s=this.stage
    s.shared.pods.value[index].copy(pod.root.position)
    v.copy(pod.eye).applyQuaternion(pod.root.quaternion).add(pod.root.position)
    const dist=v.distanceTo(s.camera.position)
    const facing=w.copy(axis).applyQuaternion(pod.root.quaternion).dot(q.subVectors(s.camera.position,v).normalize())
    const a=power*ramp(.28,.92,facing)
    const spot=hero?.78:clamp(.65+dist*.023,.71,1.27)
    this.batch.add(v,spot,spot,0,1.33,.034,.002,a*.817)
    this.batch.add(v,hero?1.891:1.886,.086,1,2.381,.093,.017,a*(hero?.781:.537))
    if(hero)this.batch.add(v,4.087,.049,1,1.786,.242,.029,a*.449)
  }

  finish(t:number){
    const bill=this.batch
    this.wreckage.draw(t,bill)
    let count=0,last=0
    for(const bit of this.bits){
      const seconds=t-bit.start
      if(seconds>bit.life)continue
      this.bits[last++]=bit
      if(seconds<0)continue
      const {p,v:velocity,life,index,size,kind}=bit
      const phase=seconds/life
      const fade=1-ramp(.32,1,phase)
      if(kind==='plume'||kind==='fire'){
        const fire=kind==='fire'
        v.copy(p).addScaledVector(velocity,seconds*(1.-phase*.347))
        v.y+=.571*seconds*seconds
        const w=size*(.35+phase*1.418)
        if(fire)bill.add(v,w,w,4,5.68,1.468*(1.-phase),.122,fade,index+phase*.645)
        else {
          const heat=1-ramp(.07,.28,phase)
          const lit=1-ramp(.0,.404,phase)
          bill.add(v,w,w,3,.056+heat*.843+lit*.216,.073+heat*.362+lit*.051,.089+heat*.087,
            fade*ramp(0,.132,phase)*.609,index+phase*.794)
        }
        continue
      }
      const chip=kind==='chip'
      const drag=chip?.762:1.877
      const dx=(1-Math.exp(-seconds*drag))/drag
      v.copy(p).addScaledVector(velocity,dx)
      const g=chip?11.2:7.357
      v.y-=g*seconds*seconds
      if(v.y<0){
        if(!chip)continue
        const bounce=Math.sqrt(-v.y/g)
        v.y=Math.max(.018,.304*Math.sin(bounce*10.31)*Math.exp(-bounce*2.15))
      }
      if(chip){
        if(count>=maxChips)continue
        dummy.position.copy(v)
        const spin=(seconds*3.79+index)*5.525
        dummy.rotation.set(spin,spin*.263,spin*.725)
        const s=size*(1-ramp(.79,1,phase))
        dummy.scale.set(s,s*(.617+.287*Math.sin(index)),s*.688)
        dummy.updateMatrix()
        this.chips.setMatrixAt(count++,dummy.matrix)
        if(phase<.26&&index>51)bill.add(v,s*2.9,s*2.9,0,1.29,.21,.028,1-phase/.26)
      } else {
        w.copy(velocity).multiplyScalar(Math.exp(-seconds*drag)*.028)
        w.y-=2*g*seconds*.028
        bill.add(v,size,size,2,6.32,1.985*(1-phase)+.412,.081,fade,0,w)
      }
    }
    this.bits.length=last
    this.chips.count=count
    if(count)this.chips.instanceMatrix.needsUpdate=true
    let lamp=1
    last=0
    for(const explosion of this.blasts){
      const {p,t:start,size}=explosion,age=t-start
      if(age>.37)continue
      this.blasts[last++]=explosion
      if(age<0)continue
      const hot=Math.exp(-age*18.76)
      const radius=size*(.805+age*7.26)
      bill.add(p,radius*3.92,radius*3.92,0,5.33,1.76,.363,hot)
      bill.add(p,radius*1.7,radius*1.7,4,7.77,3.966,.971,hot)
      bill.add(p,radius*7,.256*size,1,7.15,2.426,.51,hot)
      bill.add(p,size*(1+age*13.53),size*(1+age*13.53),5,1.523,.494,.101,hot*.844)
      const pulse=hot*size*8
      if(lamp<4)this.lamp(lamp++,p,pulse,pulse*.273,pulse*.054)
    }
    this.blasts.length=last
    last=0
    for(const trace of this.traces){
      const {start,end,t:time,ads}=trace,age=t-time
      if(age>.077)continue
      this.traces[last++]=trace
      if(age<0)continue
      const f=1-ramp(.006,.069,age)
      const dist=start.distanceTo(end)
      v.lerpVectors(start,end,clamp(.104/Math.max(.25,dist)))
      const width=(.352+Math.cos(time*931)*.091)*(1-ads*.3)
      bill.add(v,width*1.55,width*1.55,0,4.918,1.546,.259,f)
      bill.add(v,width,width,7,9.127,3.688,.94,f,time*47.75)
      bill.add(v,width*2.37,width*.163,1,3.199,1.041,.126,f)
      w.lerpVectors(start,end,clamp(age/.039+.072))
      q.lerpVectors(start,end,clamp(age/.039+.552))
      bill.segment(w,q,.022,5.493,1.597,.192,f)
      this.lamp(0,v,f*.293,f*.095,f*.016)
    }
    this.traces.length=last
    bill.finish()
  }
}
