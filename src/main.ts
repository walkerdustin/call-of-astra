import './style.css'
import { model, textures } from './assets.ts'
import { Stage } from './render.ts'
import { Game } from './game.ts'
import { el } from './menu.ts'
import { Sound } from './sound.ts'
import { Player } from './player.ts'
import { touchDevice } from './input.ts'

function failed(reason: unknown) {
  el('loader').hidden = false
  el('status').textContent =
    reason instanceof Error ? reason.message : 'Flight deck unavailable. Reload in desktop Chrome.'
  el('retry').hidden = false
  el('retry').onclick = () => location.reload()
  console.error(reason)
}

async function boot() {
  if (touchDevice) document.documentElement.classList.add('touch')
  const view = el('view') as HTMLCanvasElement
  const bar = el('progress')
  const status = el('status')
  let completed = 2
  const add = (n: number) => {
    completed += n
    bar.style.width = Math.round(completed) + '%'
  }
  view.addEventListener('webglcontextlost', () =>
    failed(Error('The graphics context was lost. Reload to reconnect the flight deck.')),
  )
  const art = textures().then(v => {
    add(18)
    return v
  })
  const kestrel = model('kestrel').then(v => {
    add(6)
    return v
  })
  const shrike = model('shrike').then(v => {
    add(5)
    return v
  })
  const vesper = model('vesper').then(v => {
    add(5)
    return v
  })
  const breach = model('breach').then(v => {
    add(3)
    return v
  })
  const fonts = Promise.all(
    ['700 64px Teko', '600 20px Barlow', '500 14px Plex'].map(s => document.fonts.load(s)),
  )
  const room = await model('hangar')
  add(21)
  const player = new Player(room.meta.blocks)
  const sound = new Sound(player)
  const decoding = sound.load(() => add(22 / Sound.count))
  const [images, weapon, pistol, drone, kit] = await Promise.all([art, kestrel, shrike, vesper, breach, fonts])
  status.textContent = 'Lighting flight deck'
  const stage = new Stage(view, images, room)
  stage.bakeLighting()
  add(9)
  const game = new Game(stage, room, weapon, pistol, drone, kit, player, sound)
  await decoding
  status.textContent = 'Calibrating range'
  add(9)
  const manual = import.meta.env.DEV && new URLSearchParams(location.search).has('capture')
  await game.prepare(manual)
  if (import.meta.env.DEV && (manual || new URLSearchParams(location.search).has('qa'))) {
    Object.assign(window, { game })
  }
}

boot().catch(failed)
