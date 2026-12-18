import { Vector3 } from 'three'
import type { Model } from './assets.ts'
import { Director } from './director.ts'
import { Drill, type Results } from './drill.ts'
import { Effects } from './effects.ts'
import { HUD } from './hud.ts'
import { Input, idle, touchDevice, type Controls } from './input.ts'
import { PlayKeyboard, holdKeys, movementKeys } from './keyboard.ts'
import { clamp, damp, mix, ramp } from './math.ts'
import { Menu, el, enterFullscreen, notice } from './menu.ts'
import { TouchControls } from './touch.ts'
import { GpuTimer, Quality, touchTop } from './quality.ts'
import { Player } from './player.ts'
import { Stage } from './render.ts'
import { introSeconds, opening } from './shared.ts'
import { Sound } from './sound.ts'
import { Weapon } from './weapon.ts'
import { Pistol } from './pistol.ts'

type Mode = 'home' | 'intro' | 'play' | 'report'
const nextFrame = () => new Promise<number>(resolve => requestAnimationFrame(resolve))
const ahead = new Vector3(),
  toward = new Vector3()

export class Game {
  stage: Stage
  sound: Sound
  player: Player
  drill: Drill
  weapon: Weapon
  pistol: Pistol
  fx: Effects
  director: Director
  menu: Menu
  hud: HUD
  input = new Input()
  mode: Mode = 'home'
  time = 0
  cinematic = 0
  private keyboard = new PlayKeyboard()
  private touch: TouchControls | null
  private replayFrom: 'home' | Results | null = null
  private finished = 0
  private previous = 0
  private lastMenuFrame = 0
  private lastPause = 0
  private pendingSize = false
  private pointer: 'idle' | 'capturing' | 'locked' | 'retry' | 'cursor' = 'idle'
  private captureTicket = 0
  private equip = 0
  private motion = { x: 0, y: 0, dx: 0, dy: 0 }
  quality = new Quality(touchDevice ? touchTop : undefined)
  // Phone GPUs render in tiles and time them unreliably. Desktop only.
  private gpu: GpuTimer | null
  private panel = el('hud') as HTMLCanvasElement
  constructor(
    stage: Stage,
    room: Model,
    kestrel: Model,
    shrike: Model,
    vesper: Model,
    kit: Model,
    player: Player,
    sound: Sound,
  ) {
    this.stage = stage
    this.player = player
    this.sound = sound
    this.fx = new Effects(stage, room, vesper, shrike)
    this.fx.casings.touch = at => this.sound.brass(at)
    this.fx.wreckage.touch = at => this.sound.tumble(at)
    this.weapon = new Weapon(stage, kestrel)
    this.pistol = new Pistol(stage, shrike)
    this.drill = new Drill(stage, room, vesper, (event, p) => sound.cue(event, this.drill.wave, p))
    this.director = new Director(stage, this.fx, player, this.weapon, this.drill, kit)
    this.player.event = event => sound.move(event)
    this.hud = new HUD(this.panel, room.meta.blocks)
    this.menu = new Menu(id => {
      if (!id || id === 'scale' || id === 'reflection' || id === 'adaptive') this.pendingSize = true
      this.mix()
    })
    this.touch = touchDevice
      ? new TouchControls(this.input, {
          pause: () => this.pause(),
          skip: () => {
            if (this.mode === 'intro') this.finishIntro(false)
          },
        })
      : null
    this.gpu = touchDevice ? null : new GpuTimer(stage.renderer.getContext() as WebGL2RenderingContext)
    this.resize()
  }
  async prepare(manual: boolean) {
    // Exercise every program before giving control to the player. A first
    // explosion, the shutter and the optic should never trigger a shader hitch.
    const { stage, director } = this
    director.reset()
    for (const t of [opening.iris + 0.27, opening.plant, opening.blast - 0.22, opening.blast + 0.11])
      stage.draw(director.frame(t - opening.iris))
    director.end()
    this.viewModel(true).pose(stage, 0, this.player)
    stage.draw(0)
    this.simulate(0.016, idle())
    stage.draw(0)
    if (!manual) this.calibrate()
    await nextFrame()
    this.lobby()
    this.poster(0)
    this.bind()
    el('loader').hidden = true
    document.body.classList.add('loaded')
    if (!this.sound.available) notice('Some audio is unavailable.', 3500)
    if (!manual) requestAnimationFrame(this.frame)
  }
  private lobby(page: 'home' | 'report' = 'home') {
    this.mode = page
    this.replayFrom = null
    document.body.classList.remove('watching')
    this.hud.resetFps()
    this.time = 0
    this.cinematic = 0
    this.input.clear()
    this.menu.show(page)
    this.release()
    this.viewModel(false)
    this.director.reset()
    this.panel.hidden = true
    this.sound.stop()
    this.lastMenuFrame = 0
  }
  private mix() {
    const { volume, music, announcements, muted } = this.menu.options
    this.sound.settings(volume / 100, music / 100, announcements, muted)
  }
  /** Time a few gameplay frames at the top quality step and start from the
   * step that should hold 60 fps. The live controller refines it in play. */
  private calibrate() {
    const { stage, quality } = this
    const gl = stage.renderer.getContext()
    const pixel = new Uint8Array(4)
    const flush = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
    quality.index = quality.top
    this.resize()
    stage.draw(0)
    flush()
    const start = performance.now()
    for (let i = 0; i < 4; i++) stage.draw(0)
    flush()
    quality.calibrate((performance.now() - start) / 4)
    this.resize()
  }
  private resize() {
    const o = this.menu.options
    const level = this.quality.level
    this.menu.live(level.scale, level.reflection)
    this.stage.reflection = o.adaptive ? level.reflection : o.reflection
    this.stage.resize(o.adaptive ? level.scale : o.scale / 100)
    this.quality.reset()
    this.hud.resize()
    this.pendingSize = false
  }
  private poster(dt: number) {
    const m = this.motion
    m.x = damp(m.x, m.dx, 4.7, dt)
    m.y = damp(m.y, m.dy, 4.7, dt)
    this.time += dt
    this.director.poster(this.time, m.x, m.y)
    this.stage.draw(this.time)
  }
  private enter(action: 'deploy' | 'quick' | 'replay') {
    this.replayFrom = action === 'replay' ? (this.mode === 'report' ? this.drill.stats : 'home') : null
    document.body.classList.toggle('watching', !!this.replayFrom)
    this.sound.unlock()
    this.mix()
    this.hud.resetFps()
    this.input.clear()
    this.menu.show(null)
    if (!this.replayFrom) void this.grabControls()
    this.finished = 0
    this.previous = performance.now()
    this.cinematic = 0
    this.time = 0
    this.viewModel(false)
    this.director.reset()
    if (action !== 'quick') {
      this.mode = 'intro'
      this.sound.intro()
    } else {
      this.start(false)
    }
  }
  private finishIntro(continuous: boolean) {
    const source = this.replayFrom
    if (!source) {
      this.start(continuous)
      return
    }
    // Restore the result and personal-best label without submitting a score.
    this.lobby(source === 'home' ? 'home' : 'report')
    if (source !== 'home') this.drill.stats = source
    this.poster(0)
  }
  private start(continuous: boolean) {
    this.mode = 'play'
    this.director.end(continuous)
    this.sound.range(this.drill.targets.length)
    this.equip = continuous ? 1 : 0
    this.hud.reset(this.time)
  }
  private pause() {
    if (this.menu.view) return
    this.quality.reset()
    this.input.clear()
    this.player.releaseTrigger()
    this.hud.resetFps()
    this.sound.pause()
    this.lastPause = performance.now()
    this.panel.hidden = true
    const kills = this.drill.stats.kills
    const text =
      this.mode === 'intro'
        ? 'Opening sequence'
        : 'Wave ' + (this.drill.wave + 1) + '   /   ' + kills + (kills === 1 ? ' drone down' : ' drones down')
    el('pause-text').textContent = this.replayFrom ? 'Intro replay' : text
    el('restart').hidden = !!this.replayFrom
    el('stop-replay').hidden = !this.replayFrom
    el('stop-replay').textContent = this.replayFrom === 'home' ? 'End replay' : 'Back to results'
    el('pause').querySelector<HTMLButtonElement>('.home-button')!.hidden = this.replayFrom === 'home'
    this.menu.show('pause')
    this.release()
  }
  private resume() {
    if (this.menu.view !== 'pause') return
    this.menu.show(null)
    this.input.clear()
    if (!this.replayFrom) void this.grabControls()
    this.previous = performance.now()
    this.sound.unlock()
    this.mix()
  }
  private release() {
    this.keyboard.release()
    this.captureTicket++
    this.pointer = 'idle'
    if (document.pointerLockElement) document.exitPointerLock()
  }
  private lockChanged() {
    if (document.pointerLockElement) {
      if (this.menu.view || this.replayFrom) {
        this.release()
        return
      }
      this.pointer = 'locked'
    } else if (this.pointer === 'locked') {
      this.pause()
    }
  }
  private async grabControls() {
    if (this.touch) {
      // Phones have no pointer or keyboard capture. Fullscreen and a landscape
      // lock are best effort. iPhone Safari refuses both.
      try {
        if (!document.fullscreenElement) await enterFullscreen()
        await (screen.orientation as ScreenOrientation & { lock?(o: string): Promise<void> }).lock?.(
          'landscape',
        )
      } catch {
        /* Play continues inside the browser UI. */
      }
      return
    }
    const surface = this.stage.renderer.domElement
    const ticket = ++this.captureTicket
    const retry = this.pointer === 'retry'
    el('notice').hidden = true
    this.pointer = 'capturing'
    try {
      if (document.pointerLockElement !== surface) {
        try {
          await surface.requestPointerLock({ unadjustedMovement: true })
        } catch (error) {
          if (ticket !== this.captureTicket) return
          if (!(error instanceof DOMException && error.name === 'NotSupportedError')) throw error
          await surface.requestPointerLock()
        }
      }
      if (ticket !== this.captureTicket) return
      // The promise can settle before the queued change event. Record the
      // grant here too, so even an immediate loss of capture pauses play.
      this.pointer = 'locked'
      this.lockChanged()
    } catch {
      if (ticket !== this.captureTicket) return
      // If the browser denies a second gesture, retain basic mouse control.
      // Pausing and resuming requests full capture again.
      this.pointer = retry ? 'cursor' : 'retry'
      notice(
        retry
          ? 'Using the visible cursor. Pause and resume to retry mouse capture.'
          : 'Mouse released. Click the view to retry capture or press P to pause.',
        4300,
      )
    }
    // Fullscreen consumes the gesture. Give raw mouse input and its
    // fallback first use of it, and ignore stale grants after a pause.
    if (ticket === this.captureTicket) await this.keyboard.acquire()
  }
  private key(e: KeyboardEvent) {
    const code = e.code,
      view = this.menu.view
    if (e.altKey || e.metaKey || (e.ctrlKey && (view || this.replayFrom))) return
    if (!view && (movementKeys.has(code) || code === 'Tab' || e.ctrlKey)) e.preventDefault()
    if (e.repeat) return
    if (!view && (code === 'ControlLeft' || code === 'ControlRight') && !this.replayFrom) {
      void this.keyboard.acquire()
    }
    if (e.ctrlKey && code === 'KeyF') return
    if (code === 'KeyF') void this.menu.fullscreen()
    else if (code === 'KeyM') this.menu.mute()
    else if (view) {
      if (code === 'KeyK') this.menu.toggle('controls')
      if (code === 'KeyI' && (view === 'home' || view === 'report')) this.enter('replay')
      if (code === 'Escape') {
        if (this.menu.back()) return
        if (view === 'pause' && performance.now() - this.lastPause > 280) this.resume()
        if (view === 'report') this.lobby()
      }
      if (code === 'KeyP' && view === 'pause') this.resume()
      if (
        code === 'Enter' &&
        !(e.target instanceof HTMLButtonElement || e.target instanceof HTMLAnchorElement)
      ) {
        if (view === 'home') this.enter('deploy')
        if (view === 'pause') this.resume()
        if (view === 'report') this.enter('quick')
      }
    } else if (this.replayFrom && (code === 'Escape' || code === 'Space' || code === 'Enter')) {
      this.finishIntro(false)
    } else if (code === 'Escape' || code === 'KeyP') {
      this.pause()
    } else if (this.mode === 'intro') {
      if (code === 'Space' || code === 'Enter') this.finishIntro(false)
      // Carry a held movement into play without buffering jumps or shots.
      else if (!this.replayFrom && holdKeys.has(code)) this.input.down(code)
    } else if (code === 'KeyH') {
      this.hud.toggle()
    } else if (movementKeys.has(code)) {
      this.input.down(code)
    }
  }
  private bind() {
    el('deploy').onclick = () => this.enter('deploy')
    for (const id of ['quick', 'restart', 'replay']) el(id).onclick = () => this.enter('quick')
    el('resume').onclick = () => this.resume()
    for (const button of document.querySelectorAll<HTMLButtonElement>('.watch'))
      button.onclick = () => this.enter('replay')
    el('stop-replay').onclick = () => this.finishIntro(false)
    for (const button of document.querySelectorAll<HTMLButtonElement>('.home-button'))
      button.onclick = () => this.lobby()
    for (const control of document.querySelectorAll<HTMLElement>('main button, main a')) {
      control.addEventListener('mouseenter', () => this.sound.ui())
      control.addEventListener('click', () => {
        if (this.menu.view) this.sound.ui(true)
      })
    }
    window.addEventListener('resize', () => (this.pendingSize = true))
    window.addEventListener('keydown', e => this.key(e))
    window.addEventListener('keyup', e => this.input.up(e.code))
    let wheelTime = -Infinity
    window.addEventListener(
      'wheel',
      e => {
        if (this.menu.view || this.replayFrom) return
        e.preventDefault()
        if (this.mode !== 'play' || !e.deltaY) return
        // Treat consecutive trackpad or freewheel deltas as one gesture.
        if (e.timeStamp - wheelTime > 167) this.input.wheel()
        wheelTime = e.timeStamp
      },
      { passive: false },
    )
    window.addEventListener('blur', () => this.pause())
    // The rotate prompt covers a portrait screen, so hold the action behind it.
    matchMedia('(orientation: portrait)').addEventListener('change', e => {
      if (this.touch && e.matches && this.mode !== 'home' && this.mode !== 'report') this.pause()
    })
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) this.pause()
      else this.hud.resetFps()
    })
    document.addEventListener('pointerlockchange', () => this.lockChanged())
    document.addEventListener('fullscreenchange', () => {
      if (this.menu.view || this.replayFrom || this.touch) return
      if (document.fullscreenElement) void this.keyboard.acquire()
      else {
        this.keyboard.release()
        this.input.clear()
        this.keyboard.warn()
      }
    })
    document.addEventListener('contextmenu', e => {
      if (!this.menu.view) e.preventDefault()
    })
    document.addEventListener('mousedown', e => {
      if (this.menu.view || this.replayFrom) return
      e.preventDefault()
      if (this.pointer === 'retry') {
        void this.grabControls()
        return
      }
      if (this.pointer === 'capturing') return
      if (this.mode === 'play' || (this.mode === 'intro' && e.button === 2)) this.input.down('Mouse' + e.button)
    })
    document.addEventListener('mouseup', e => this.input.up('Mouse' + e.button))
    document.addEventListener('mousemove', e => {
      if (this.mode === 'home') {
        this.motion.dx = (e.clientX / innerWidth) * 2 - 1
        this.motion.dy = (e.clientY / innerHeight) * 2 - 1
      }
      if (!this.menu.view && this.mode === 'play' && (this.pointer === 'locked' || this.pointer === 'cursor'))
        this.input.motion(e.movementX, e.movementY)
    })
  }

  private end() {
    this.mode = 'report'
    this.panel.hidden = true
    this.hud.resetFps()
    this.menu.result(this.drill.stats)
    this.release()
    this.input.clear()
    this.sound.stopDeck()
  }
  private viewModel(pistol: boolean) {
    this.pistol.mount.visible = pistol
    this.weapon.mount.visible = !pistol
    return pistol ? this.pistol : this.weapon
  }
  private simulate(dt: number, control: Controls) {
    const { player: p, drill, stage, fx } = this
    const { field, bob, sensitivity } = this.menu.options
    const t = (this.time += dt)
    if (drill.done) {
      this.finished += dt
      control = idle()
    }
    p.tick(dt, control, sensitivity, drill.done)
    p.camera(stage.camera, t, field, bob / 100)
    drill.tick(dt, t, stage.camera, p.moved)
    const hit = p.canFire && !drill.done ? drill.shoot(stage.camera, p) : null
    this.equip = clamp(this.equip + dt / 0.214)
    const view = this.viewModel(p.pistol)
    view.pose(stage, t, p, ramp(0, 1, this.equip) * p.loadout.equipped, bob / 100)
    if (hit) {
      fx.shot(t, view.tip, p.aim, hit, p.pistol)
      if (p.pistol) fx.casings.eject(t, fx.intoRoom(this.pistol.port), stage.camera.quaternion, p.velocity)
      this.hud.shot(hit, t)
      this.sound.shot(hit, drill.stats.chain)
    }
  }
  /** Advance the simulation independently of presentation and film sampling. */
  advance(dt: number, control: Controls) {
    // Substep movement and combat when a frame is missed. Mouse deltas and
    // instant actions belong to the first step of a rendered frame only.
    const steps = Math.max(1, Math.ceil(dt * 60 - 0.00001))
    for (let i = 0; i < steps; i++) {
      this.simulate(dt / steps, control)
      if (!i && steps > 1)
        control = {
          ...control,
          dx: 0,
          dy: 0,
          jump: false,
          reload: false,
          inspect: false,
          pressed: false,
          select: undefined,
        }
    }
    const { stage, fx, drill, time } = this
    fx.begin(time)
    for (const a of drill.targets) fx.drone(a.pod, a.slot)
    fx.finish(time)
    this.sound.track(drill)
    stage.telemetry.refresh(time, drill.wave, drill.remaining)
  }
  /** Touch look slows near a live drone, like the aim friction of console
   * and mobile shooters. It never pulls the view toward a target. */
  private friction(control: Controls) {
    if (!control.dx && !control.dy) return control
    const camera = this.stage.camera
    camera.getWorldDirection(ahead)
    let factor = 1
    for (const a of this.drill.targets) {
      if (!a.visible || a.status !== 'live') continue
      toward.subVectors(a.position, camera.position)
      const reach = Math.atan2(0.82, toward.length())
      factor = Math.min(factor, mix(0.42, 1, clamp(ahead.angleTo(toward) / reach)))
    }
    return { ...control, dx: control.dx * factor, dy: control.dy * factor }
  }
  play(dt: number, control: Controls) {
    if (this.touch) {
      control = this.friction(control)
      this.touch.update(this.player)
    }
    this.advance(dt, control)
    this.stage.draw(this.time)
    this.hud.draw(this.player, this.drill, this.time, this.keyboard.locked)
    if (this.finished > 1.386) this.end()
  }
  /** Feed one displayed frame to the quality controller. Steps up only in
   * play, so the opening never sharpens partway through a shot. */
  private adapt(now: number, interval: number) {
    this.gpu?.end()
    if (this.quality.observe(now, interval, this.gpu?.read(), this.mode === 'play')) this.pendingSize = true
  }
  frame = (now: number) => {
    const dt = Math.max(0, (now - this.previous) * 0.001)
    this.previous = now
    const resized = this.pendingSize
    if (resized && innerWidth && innerHeight) this.resize()
    const measuring =
      this.menu.options.adaptive && !this.menu.view && (this.mode === 'intro' || this.mode === 'play')
    if (measuring) this.gpu?.begin()
    if (this.mode === 'home') {
      // An idle title/menu shouldn't drive the GPU at the display's peak rate.
      if (resized || now - this.lastMenuFrame >= 32.2) {
        this.poster(Math.min(0.115, (now - this.lastMenuFrame) * 0.001))
        this.lastMenuFrame = now
        this.hud.countFrame(now)
      }
    } else if (this.menu.view) {
      if (resized) this.stage.draw(this.time)
    } else if (this.mode === 'intro') {
      this.cinematic = Math.min(this.cinematic + dt, introSeconds)
      this.time = this.director.frame(this.cinematic, this.menu.options.field)
      if (this.cinematic >= introSeconds) {
        this.finishIntro(true)
        if (!this.menu.view) this.play(0, idle())
      } else this.stage.draw(this.time)
    } else if (this.mode === 'play') {
      this.play(Math.min(dt, 0.164), this.input.sample())
    }
    if (measuring) this.adapt(now, dt * 1000)
    if (!this.menu.view) this.hud.countFrame(now)
    this.touch?.show(this.menu.view || this.mode === 'home' || this.mode === 'report' ? 'off' : this.mode)
    requestAnimationFrame(this.frame)
  }
}
