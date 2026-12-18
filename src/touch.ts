import { touchLook, type Input } from './input.ts'
import { el } from './menu.ts'
import type { Player } from './player.ts'

const deadZone = 0.14
// Drag the stick this far past its ring, roughly forward, to sprint.
const sprintReach = 1.32
const sprintCone = 0.7
// A press on ADS longer than this is a hold and releases with the finger.
const holdTime = 280

// Momentary buttons press the same codes as the keyboard.
const keys = { jump: 'Space', crouch: 'KeyX', reload: 'KeyR', inspect: 'KeyV', swap: 'KeyQ' } as const
type Key = keyof typeof keys
type Action = Key | 'fire' | 'aim' | 'pause' | 'skip'
type Contact =
  | { role: 'stick'; x: number; y: number }
  | { role: 'look' | 'fire' | 'aim'; x: number; y: number; since: number }
  | { role: 'button'; action: Key }
export type TouchState = 'off' | 'intro' | 'play'

/** Phone and tablet controls. A floating stick on the left, drag to look on
 * the right, and buttons that drive the same codes as the keyboard and mouse.
 */
export class TouchControls {
  private root = el('touch')
  private stick = el('stick')
  private knob = this.stick.querySelector<HTMLElement>('.knob')!
  private buttons = new Map<Action, HTMLElement>()
  private contacts = new Map<number, Contact>()
  private aimLatched = false
  private state: TouchState = 'off'
  private flags = new Map<string, boolean>()
  private swapLabel = ''
  private input: Input
  private actions: { pause(): void; skip(): void }
  constructor(input: Input, actions: { pause(): void; skip(): void }) {
    this.input = input
    this.actions = actions
    for (const node of this.root.querySelectorAll<HTMLElement>('[data-act]'))
      this.buttons.set(node.dataset.act as Action, node)
    const r = this.root
    r.addEventListener('pointerdown', e => this.down(e))
    r.addEventListener('pointermove', e => this.move(e))
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture'] as const)
      r.addEventListener(type, e => this.up(e))
    // Long presses must not open a context menu or select text.
    r.addEventListener('contextmenu', e => e.preventDefault())
    input.cleared = () => this.reset()
  }

  show(state: TouchState) {
    if (state === this.state) return
    this.state = state
    this.root.hidden = state === 'off'
    this.root.classList.toggle('intro', state === 'intro')
    if (state !== 'play') this.reset()
  }

  /** Drop every finger and latch. Input.clear() calls this. */
  reset() {
    for (const id of this.contacts.keys()) {
      if (this.root.hasPointerCapture(id)) this.root.releasePointerCapture(id)
    }
    this.contacts.clear()
    this.aimLatched = false
    this.stick.classList.remove('active', 'sprint')
    this.knob.style.transform = ''
    this.stick.style.left = this.stick.style.top = ''
    for (const node of this.buttons.values()) node.classList.remove('held')
  }

  /** Mirror the player's state on the buttons, touching the DOM only on change. */
  update(p: Player) {
    if (this.state !== 'play') return
    this.flag('aim', 'on', this.aimLatched || this.held('aim'))
    this.flag('crouch', 'on', p.crouch > 0.5)
    this.flag('reload', 'alert', !p.reload && p.ammo <= p.loadout.capacity / 4)
    this.flag('reload', 'busy', p.reload > 0)
    const label = p.pistol ? 'Rifle' : 'Pistol'
    if (label !== this.swapLabel) {
      this.swapLabel = label
      this.buttons.get('swap')!.querySelector('span')!.textContent = label
    }
  }

  private flag(action: Action, name: string, on: boolean) {
    const key = action + name
    if (this.flags.get(key) === on) return
    this.flags.set(key, on)
    this.buttons.get(action)!.classList.toggle(name, on)
  }

  private held(action: Action) {
    for (const c of this.contacts.values()) if (c.role === action) return true
    return false
  }

  private down(e: PointerEvent) {
    // Ignore a mouse on a touch laptop. The desktop handlers take it.
    if (e.pointerType === 'mouse') return
    e.preventDefault()
    const node = (e.target as HTMLElement).closest<HTMLElement>('[data-act]')
    const action = node?.dataset.act as Action | undefined
    if (action === 'pause') return this.actions.pause()
    if (action === 'skip') return this.actions.skip()
    if (this.state !== 'play') return
    this.root.setPointerCapture(e.pointerId)
    const { clientX: x, clientY: y } = e
    if (action === 'fire' || action === 'aim') {
      node!.classList.add('held')
      this.contacts.set(e.pointerId, { role: action, x, y, since: e.timeStamp })
      if (action === 'fire') this.input.down('Mouse0')
      else if (!this.aimLatched) this.input.down('Mouse2')
      return
    }
    if (action) {
      node!.classList.add('held')
      this.contacts.set(e.pointerId, { role: 'button', action })
      this.input.down(keys[action])
      return
    }
    const stickFree = ![...this.contacts.values()].some(c => c.role === 'stick')
    if (x < innerWidth * 0.42 && stickFree) {
      // Center the stick under the thumb, kept fully on screen.
      const radius = this.stick.offsetWidth / 2
      const cx = Math.max(radius + 8, Math.min(x, innerWidth * 0.42))
      const cy = Math.max(radius + 8, Math.min(y, innerHeight - radius - 8))
      this.stick.style.left = cx + 'px'
      this.stick.style.top = cy + 'px'
      this.stick.classList.add('active')
      this.contacts.set(e.pointerId, { role: 'stick', x: cx, y: cy })
      this.steer(x - cx, y - cy)
    } else {
      this.contacts.set(e.pointerId, { role: 'look', x, y, since: e.timeStamp })
    }
  }

  private move(e: PointerEvent) {
    const c = this.contacts.get(e.pointerId)
    if (!c || c.role === 'button') return
    if (c.role === 'stick') {
      this.steer(e.clientX - c.x, e.clientY - c.y)
      return
    }
    // Fire and aim double as look surfaces, so the thumb can track while shooting.
    let dx = 0,
      dy = 0
    for (const sample of e.getCoalescedEvents?.() ?? [e]) {
      dx += sample.clientX - c.x
      dy += sample.clientY - c.y
      c.x = sample.clientX
      c.y = sample.clientY
    }
    this.input.motion(dx * touchLook, dy * touchLook)
  }

  private up(e: PointerEvent) {
    const c = this.contacts.get(e.pointerId)
    if (!c) return
    this.contacts.delete(e.pointerId)
    if (c.role === 'stick') {
      this.stick.classList.remove('active', 'sprint')
      this.knob.style.transform = ''
      this.stick.style.left = this.stick.style.top = ''
      this.input.steer(0, 0, false)
      return
    }
    if (c.role === 'button') {
      this.input.up(keys[c.action])
      this.buttons.get(c.action)!.classList.remove('held')
      return
    }
    if (c.role === 'fire') {
      this.input.up('Mouse0')
      this.buttons.get('fire')!.classList.remove('held')
    }
    if (c.role === 'aim') {
      this.buttons.get('aim')!.classList.remove('held')
      // A tap toggles the sight. A press held past holdTime acts like the mouse button.
      const tap = e.type === 'pointerup' && e.timeStamp - c.since < holdTime
      this.aimLatched = tap && !this.aimLatched
      if (!this.aimLatched) this.input.up('Mouse2')
    }
  }

  private steer(dx: number, dy: number) {
    const radius = this.stick.offsetWidth / 2
    const reach = Math.hypot(dx, dy) / radius
    const knob = Math.min(1, reach)
    const angle = Math.atan2(dx, -dy)
    this.knob.style.transform = `translate(${Math.sin(angle) * knob * radius}px, ${-Math.cos(angle) * knob * radius}px)`
    const run = reach > sprintReach && Math.abs(angle) < sprintCone
    this.stick.classList.toggle('sprint', run)
    if (run && this.aimLatched) {
      this.aimLatched = false
      if (!this.held('aim')) this.input.up('Mouse2')
    }
    // Rescale past the dead zone so small pushes still walk smoothly.
    const strength = Math.max(0, (knob - deadZone) / (1 - deadZone))
    this.input.steer(Math.sin(angle) * strength, Math.cos(angle) * strength, run)
  }
}
