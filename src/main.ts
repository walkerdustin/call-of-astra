import { model, textures } from './assets.ts'
import { Stage } from './render.ts'
import { Weapon } from './weapon.ts'
import { Player } from './player.ts'
import { Effects } from './effects.ts'
import { Drill } from './drill.ts'
import { idle } from './input.ts'
import { Director } from './director.ts'
const [tex,room,gun,bot]=await Promise.all([textures(),model('hangar'),model('kestrel'),model('vesper')])
const stage=new Stage(document.querySelector('canvas')!,tex,room)
stage.bakeLighting()
const weapon=new Weapon(stage,gun)
const player=new Player(room.meta.blocks)
const fx=new Effects(stage,room)
const drill=new Drill(stage,room,bot,()=>{})
drill.reset()
let t=0
function advance(dt=.016,input=idle()){
  t+=dt
  player.tick(dt,input)
  player.camera(stage.camera,t)
  drill.tick(dt,t,stage.camera,player.moved)
  const hit=player.canFire?drill.shoot(stage.camera,player):null
  weapon.pose(stage,t,player)
  if(hit)fx.shot(t,weapon.tip,player.aim,hit)
  fx.begin(t)
  for(const a of drill.targets)fx.drone(a.pod,a.slot)
  fx.finish(t)
  stage.draw(t)
  return drill.stats
}
advance()
window.addEventListener('resize',()=>{stage.resize();stage.draw(t)})
const director=new Director(stage,fx,player,weapon,drill)
const movie=(t:number)=>{stage.draw(director.frame(t))}
Object.assign(window,{stage,weapon,drill,player,fx,advance,idle,director,movie})
