import * as T from 'three'
import { Spring, bell, clamp, damp, ease, mix } from './math.ts'
import { capacity, room, type Block } from './shared.ts'
import type { Controls } from './input.ts'

const radius=.321
export const reloadTime=1.52
export const inspectTime=2.48
export const interval=.092
export type PlayerEvent='step'|'stride'|'land'|'up'|'down'|'swap'|'seal'|'ready'|'inspect'|'empty'

/** Resolve the capsule against a block, including the rounded contact at corners. */
export function separate(position:T.Vector3,b:Block){
  const u=position.x-b.x,v=position.z-b.z
  const dx=u-clamp(u,-b.w/2,b.w/2),dz=v-clamp(v,-b.d/2,b.d/2)
  const d=dx*dx+dz*dz
  if(d>=radius*radius)return
  if(d>1e-10){
    const factor=radius/Math.sqrt(d)-1
    position.x+=dx*factor
    position.z+=dz*factor
  }else if(b.w/2-Math.abs(u)<b.d/2-Math.abs(v)){
    position.x=b.x+Math.sign(u||1)*(b.w/2+radius)
  }else position.z=b.z+Math.sign(v||1)*(b.d/2+radius)
}

export class Player {
  position=new T.Vector3()
  velocity=new T.Vector3()
  yaw=0
  pitch=.042
  aim=0
  aimT=0
  sprint=0
  crouch=0
  stride=0
  walking=0
  lastStep=0
  speed=0
  swayX=0
  swayY=0
  strafe=0
  climb=0
  yawImpulse=new Spring(1350,20)
  pitchImpulse=new Spring(1070,19)
  impact=new Spring(1180,17)
  jumpSpring=new Spring(357,11)
  kick=new Spring(1480,26)
  twist=new Spring(1050,18)
  ammo=capacity
  reload=0
  inspect=0
  cooldown=0
  muzzle=0
  spread=0
  canFire=false
  aiming=false
  moved=false
  private clicks=0
  private trigger=false
  private blocks: Block[]
  event:(name:PlayerEvent)=>void=()=>{}
  constructor(blocks:Block[]){
    this.blocks=blocks.filter(b=>(b.y??0)<1.9)
    this.position.set(0,0,room.spawnZ)
  }
  reset(){
    this.position.set(0,0,room.spawnZ)
    this.velocity.setScalar(0)
    this.yaw=0;this.pitch=.042
    this.aim=this.aimT=this.sprint=this.crouch=this.stride=this.walking=this.lastStep=0
    this.speed=this.swayX=this.swayY=this.strafe=this.climb=0
    this.ammo=capacity;this.reload=this.inspect=this.cooldown=this.muzzle=this.spread=0
    this.trigger=this.aiming=this.canFire=this.moved=false
    this.clicks=0
    for(const spring of [this.yawImpulse,this.pitchImpulse,this.impact,this.jumpSpring,this.kick,this.twist])spring.reset()
  }
  tick(dt:number,c:Controls,sensitivity=1){
    this.yawImpulse.update(dt);this.pitchImpulse.update(dt);this.kick.update(dt)
    this.twist.update(dt);this.impact.update(dt);this.jumpSpring.update(dt)
    const factor=.0018*sensitivity*mix(1,.604,this.aim)
    const dx=c.dx*factor,dy=c.dy*factor
    this.yaw-=dx
    this.pitch=clamp(this.pitch-dy,-1.491,1.491)
    this.swayX=clamp(damp(this.swayX,0,11.38,dt)+dx*.522,-.083,.083)
    this.swayY=clamp(damp(this.swayY,0,11.38,dt)+dy*.472,-.072,.072)
    this.cooldown=this.cooldown>0?this.cooldown-dt:0
    this.muzzle=Math.max(0,this.muzzle-dt)
    this.spread=damp(this.spread,0,6.32,dt)
    this.clicks=c.shoot&&!this.trigger?.118:Math.max(this.clicks-dt,0)
    this.trigger=c.shoot
    if(c.inspect&&this.reload===0&&!c.shoot&&!c.aim){
      this.inspect=.001
      this.event('inspect')
    }
    if(this.inspect){
      this.inspect+=dt
      if(this.inspect>=inspectTime||c.shoot||c.aim||c.reload||c.run)this.inspect=0
    }
    if(!this.reload&&(c.reload&&this.ammo<capacity||!this.ammo&&this.cooldown<=0)){
      this.inspect=0
      this.reload=.0001
    }
    if(this.reload){
      const start=this.reload
      this.reload+=dt
      const cross=(t:number)=>start<t&&this.reload>=t
      if(cross(.162))this.event('swap')
      if(cross(.436))this.event('empty')
      if(cross(1.014)){this.ammo=capacity;this.event('seal');this.impact.kick(.249)}
      if(cross(1.226))this.event('ready')
      if(this.reload>=reloadTime)this.reload=0
    }
    const aiming=c.aim&&this.reload===0
    if(aiming!==this.aiming)this.event(aiming?'up':'down')
    this.aiming=aiming
    this.aimT=clamp(this.aimT+dt*(aiming?1/.224:-1/.181))
    this.aim=ease(this.aimT)
    const sprinting=c.run&&c.ahead>0&&!c.crouch&&!c.aim&&!c.shoot&&!this.clicks&&!this.reload&&!this.inspect&&this.cooldown<.006
    this.sprint=damp(this.sprint,+sprinting,sprinting?11.2:18.9,dt)
    this.crouch=damp(this.crouch,+c.crouch,14.7,dt)
    this.move(dt,c)
    this.canFire=(c.shoot||this.clicks>0)&&this.ammo>0&&!this.reload&&this.cooldown<=0&&this.sprint<.32
    this.moved=!!(c.shoot||c.ahead||c.side||c.jump)
  }
  private move(dt:number,c:Controls){
    const cos=Math.cos(this.yaw),sin=Math.sin(this.yaw)
    const speed=mix(4.14+this.sprint*2.7,2.38,this.aim)*(1-this.crouch*.51)
    const scale=speed/Math.max(1,Math.hypot(c.ahead,c.side))
    const vx=(cos*c.side-sin*c.ahead)*scale,vz=(-sin*c.side-cos*c.ahead)*scale
    const v=this.velocity,p=this.position
    const air=p.y>0
    const k=air?5.3:(c.ahead||c.side?16.15:20.9)
    v.x=damp(v.x,vx,k,dt);v.z=damp(v.z,vz,k,dt)
    this.strafe=damp(this.strafe,c.side,9.25,dt)
    if(!air&&c.jump){
      v.y=4.79
      this.jumpSpring.kick(-.61)
      this.event('stride')
    }
    const startX=p.x,startZ=p.z
    // Keep sweeps short enough to resolve narrow posts even if a frame was dropped.
    const count=Math.ceil(dt/.009)
    for(let i=0;i<count;i++){
      const delta=dt/count
      p.x+=v.x*delta;p.z+=v.z*delta
      v.y-=17.9*delta
      p.y+=v.y*delta
      if(p.y<=0){
        if(v.y<-1.73){this.jumpSpring.kick(-1.899);this.event('land')}
        p.y=v.y=0
      }
      for(const block of this.blocks)separate(p,block)
      p.x=clamp(p.x,-9.048,9.239);p.z=clamp(p.z,-12.848,12.78)
    }
    this.speed=Math.hypot(p.x-startX,p.z-startZ)/Math.max(.0001,dt)
    this.walking=damp(this.walking,air?0:clamp(this.speed/3.39),13.3,dt)
    this.climb=damp(this.climb,v.y,8.13,dt)
    this.stride+=(1.432+this.speed*.218)*Math.PI*dt*clamp(this.speed*1.15)*(air?.087:1)
    const foot=Math.floor((this.stride+.612)/Math.PI)
    if(foot!==this.lastStep&&this.walking>.27){
      this.event(this.sprint>.54?'stride':'step')
      this.lastStep=foot
    }
  }
  fire(side:number) {
    this.ammo--
    this.cooldown=interval+this.cooldown
    this.clicks=0
    this.canFire=false
    this.muzzle=.093
    this.spread=clamp(this.spread+.442)
    this.kick.kick(1.78-this.aim*.855)
    this.twist.kick(1.176*side)
    this.pitchImpulse.kick(.762-this.aim*.33)
    this.yawImpulse.kick(side*.288)
  }
  camera(camera:T.PerspectiveCamera,t:number,field=63,intensity=1){
    const amp=this.walking*(1-.634*this.aim)*intensity
    const roll=-(this.strafe*.0139+Math.sin(this.stride)*.0046*amp)*(1-this.aim*.848)
    const swing=.022*amp*Math.sin(this.stride)
    const bob=-.024*amp*Math.cos(this.stride*2)+this.jumpSpring.value
    const fire=bell(this.muzzle,.079,.014)
    camera.position.copy(this.position)
    camera.position.x+=swing*Math.cos(this.yaw)
    camera.position.z-=swing*Math.sin(this.yaw)
    camera.position.y+=1.67-.564*this.crouch+bob+.0036*Math.sin(t*1.997)*(1-this.aim)
    camera.rotation.set(this.pitch+this.pitchImpulse.value+this.impact.value+.0019*fire,this.yaw+this.yawImpulse.value,roll,'YXZ')
    const fov=mix(field+this.sprint*4.113,field*.667,this.aim)
    if(Math.abs(camera.fov-fov)>.0001){
      camera.fov=fov
      camera.updateProjectionMatrix()
    }
    camera.updateMatrixWorld()
  }
}
