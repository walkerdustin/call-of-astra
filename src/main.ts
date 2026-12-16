import { model, textures } from './assets.ts'
import { Stage } from './render.ts'

const [tex,room]=await Promise.all([textures(),model('hangar')])
const stage=new Stage(document.querySelector('canvas')!,tex,room)
stage.camera.position.set(0,1.67,10.3)
stage.camera.lookAt(0,2.23,-3)
stage.draw(0)
window.addEventListener('resize',()=>{stage.resize();stage.draw(0)})
Object.assign(window,{stage})
