import { accuracy, grade, type Results } from './drill.ts'
import { file } from './files.ts'
import { defaultSensitivity, sensitivityUnit, touchDevice } from './input.ts'
import { clamp } from './math.ts'

export const el = (id: string) => document.getElementById(id)!
export const two = (n: number) => String(Math.floor(n)).padStart(2, '0')
export function clock(t: number, decimal = false) {
  const tenths = Math.floor(t * 10)
  return two(tenths / 600) + ':' + two((tenths / 10) % 60) + (decimal ? '.' + (tenths % 10) : '')
}

const preferencesKey = 'astra.cold-start.preferences'
const bestKey = 'astra.cold-start.high-score'
// Phone GPUs get a lighter default. Stage also caps their pixel count.
const defaults = {
  sensitivity: defaultSensitivity,
  field: 63,
  bob: 100,
  // The game picks resolution and reflections to hold about 60 fps. The two
  // manual values below apply when the player switches this off.
  adaptive: true,
  scale: touchDevice ? 100 : 120,
  reflection: !touchDevice,
  volume: 78,
  music: 43,
  announcements: true,
  muted: false,
}
type Preferences = typeof defaults
type Option = keyof Preferences
const fields: [Option, string, number?, number?, number?, string?][] = [
  ['sensitivity', touchDevice ? 'Look sensitivity' : 'Mouse sensitivity', 0.1, 10, 0.01, '×'],
  ['field', 'Vertical field of view', 50, 85, 1, '°'],
  ['bob', 'Walk motion', 0, 125, 5, '%'],
  ['adaptive', 'Adaptive quality'],
  ['scale', 'Render resolution', 50, 150, 5, '%'],
  ['reflection', 'Floor reflections'],
  ['volume', 'Master volume', 0, 100, 1, '%'],
  ['music', 'Music in play', 0, 100, 1, '%'],
  ['announcements', 'Range announcements'],
]
const bindings = [
  ['Move', 'W A S D'],
  ['Look', 'Mouse'],
  ['Sprint', 'Hold Shift'],
  ['Fire', 'LMB'],
  ['Crouch', 'Hold Ctrl or C'],
  ['Aim', 'Hold RMB'],
  ['Toggle crouch', 'X'],
  ['Reload', 'R'],
  ['Jump', 'Space'],
  ['Inspect', 'V'],
  ['Rifle / pistol', '1 / 2'],
  ['Swap weapon', 'Q / Wheel'],
  ['Hide HUD', 'H'],
  ['Mute', 'M'],
  ['Fullscreen', 'F'],
  ['Pause', 'Esc / P'],
  ['Skip intro', 'Space'],
  ['Replay intro', 'I'],
]
const touchBindings = [
  ['Move', 'Left thumb'],
  ['Look', 'Drag right side'],
  ['Sprint', 'Push stick past ring'],
  ['Fire', 'Round button'],
  ['Aim', 'Tap sight to toggle'],
  ['Hold to aim', 'Hold sight'],
  ['Fire while turning', 'Drag from fire'],
  ['Crouch', 'Chevrons down'],
  ['Jump', 'Chevrons up'],
  ['Reload', 'Circular arrow'],
  ['Inspect', 'Eye'],
  ['Switch weapon', 'Weapon tag'],
  ['Pause', 'Top bars'],
  ['Skip intro', 'Skip'],
]
const screens = ['home', 'pause', 'report', 'options', 'controls'] as const
type Screen = (typeof screens)[number]
type Base = Exclude<Screen, 'options' | 'controls'>

function read(key: string) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
function save(key: string, value: string) {
  try {
    localStorage.setItem(key, value)
  } catch {
    /* Storage can be disabled for local files. The session still works. */
  }
}
function settings(): Preferences {
  const values = { ...defaults }
  try {
    const data = JSON.parse(read(preferencesKey) ?? '{}') as Partial<Preferences> & { version?: number }
    // Earlier releases saved every setting, including untouched defaults.
    // Move those to 1.0 and preserve the feel of other saved speeds.
    if ((data.version ?? 1) < 3 && typeof data.sensitivity === 'number') {
      const oldDefault = data.version === 2 ? 0.8 : 1
      data.sensitivity =
        data.sensitivity === oldDefault
          ? defaultSensitivity
          : Number((data.sensitivity / sensitivityUnit).toFixed(2))
    }
    for (const [id, , min, max] of fields) {
      const v = data[id]
      if (typeof defaults[id] === 'number' && typeof v === 'number' && Number.isFinite(v)) {
        Object.assign(values, { [id]: clamp(v, min, max) })
      } else if (typeof defaults[id] === 'boolean' && typeof v === 'boolean') {
        Object.assign(values, { [id]: v })
      }
    }
    values.muted = data.muted === true
  } catch {
    /* Ignore incomplete or stale settings. */
  }
  return values
}

export function enterFullscreen() {
  return document.documentElement.requestFullscreen({ navigationUI: 'hide' })
}

let noticeTime = 0
export function notice(message: string, duration = 2100) {
  clearTimeout(noticeTime)
  const box = el('notice')
  box.hidden = false
  box.textContent = message
  const timer = window.setTimeout(() => (box.hidden = true), duration)
  noticeTime = timer
  // A later message, e.g. audio feedback, owns the box until its own timeout.
  return () => {
    if (noticeTime !== timer) return
    clearTimeout(timer)
    box.hidden = true
  }
}

export class Menu {
  options = settings()
  view: Screen | null = null
  private parent: Base = 'home'
  private high = Number(read(bestKey)) || 0
  private refresh: (() => void)[] = []
  // The adaptive controller's current choice, shown while it is in charge.
  private auto = { scale: 100, reflection: false }
  private change: (option?: Option) => void
  constructor(change: (option?: Option) => void) {
    this.change = change
    for (const [id, title, min, max, step, suffix] of fields) {
      const row = document.createElement('label')
      const name = document.createElement('span')
      name.textContent = title
      const input = document.createElement('input')
      const output = document.createElement('output')
      row.append(name, input)
      const range = typeof min === 'number'
      input.id = 'set-' + id
      input.type = range ? 'range' : 'checkbox'
      if (range) {
        input.min = String(min)
        input.max = String(max)
        input.step = String(step)
        row.append(output)
      }
      const sync = () => {
        const live = this.options.adaptive && (id === 'scale' || id === 'reflection')
        const value = live ? this.auto[id as 'scale' | 'reflection'] : this.options[id]
        if (range) {
          const n = value as number
          input.value = String(n)
          output.textContent =
            (live ? 'Auto ' : '') + (step! < 1 ? n.toFixed(2).replace(/0$/, '') : String(n)) + suffix
        } else input.checked = !!value
      }
      sync()
      this.refresh.push(sync)
      input.addEventListener('input', () => {
        Object.assign(this.options, { [id]: range ? input.valueAsNumber : input.checked })
        if (id === 'volume') this.options.muted = false
        // Taking either graphics control hands it back to the player.
        if (id === 'scale' || id === 'reflection') this.options.adaptive = false
        this.refresh.forEach(update => update())
        this.changed(id)
      })
      el('fields').append(row)
    }
    if (touchDevice) el('input-kind').textContent = 'Touch screen'
    for (const [title, key] of touchDevice ? touchBindings : bindings) {
      const row = document.createElement('div')
      const name = document.createElement('span'),
        kbd = document.createElement('kbd')
      name.textContent = title
      kbd.textContent = key
      row.append(name, kbd)
      el('bindings').append(row)
    }
    el('defaults').onclick = () => {
      Object.assign(this.options, defaults)
      this.refresh.forEach(sync => sync())
      this.changed()
    }
    el('settings').onclick = () => this.toggle('options')
    el('keys').onclick = () => this.toggle('controls')
    el('audio').onclick = () => this.mute()
    el('fullscreen').onclick = () => this.fullscreen()
    document
      .querySelectorAll<HTMLButtonElement>('.close')
      .forEach(button => (button.onclick = () => this.back()))
    document.addEventListener('fullscreenchange', () => this.icons())
    ;(el('creator-cutout') as HTMLImageElement).src = file('art/creator.png')
    this.icons()
  }
  /** Show the adaptive controller's choice in the settings. */
  live(scale: number, reflection: boolean) {
    this.auto = { scale: Math.round(scale * 100), reflection }
    if (this.options.adaptive) this.refresh.forEach(sync => sync())
  }
  private icons() {
    const muted = this.options.muted || this.options.volume === 0
    el('sound-icon').setAttribute('href', muted ? '#mute' : '#speaker')
    el('audio-label').textContent = muted ? 'Audio off' : 'Audio on'
    el('full-label').textContent = document.fullscreenElement ? 'Windowed' : 'Fullscreen'
  }
  private changed(id?: Option) {
    save(preferencesKey, JSON.stringify({ version: 3, ...this.options }))
    this.icons()
    this.change(id)
  }
  mute() {
    if (!this.options.volume) {
      this.options.volume = defaults.volume
      this.options.muted = false
      this.refresh.forEach(sync => sync())
    } else this.options.muted = !this.options.muted
    this.changed('muted')
    if (!this.view) notice(this.options.muted ? 'Audio off' : 'Audio on', 1000)
  }
  async fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen()
      else await enterFullscreen()
    } catch {
      notice(
        touchDevice
          ? 'Fullscreen unavailable in this browser.'
          : 'Fullscreen unavailable. Use C or X to crouch.',
      )
    }
  }
  toggle(panel: 'controls' | 'options') {
    this.show(this.view === panel ? this.parent : panel)
  }
  back() {
    if (this.view !== this.parent) {
      this.show(this.parent)
      return true
    }
    return false
  }
  show(page: Screen | null) {
    this.view = page
    if (document.activeElement instanceof HTMLElement) document.activeElement.blur()
    const overlay = el('overlay')
    overlay.hidden = !page
    if (!page) return
    if (page !== 'options' && page !== 'controls') this.parent = page
    overlay.classList.toggle('dim', this.parent !== 'home')
    overlay.classList.toggle('configuration', page === 'options' || page === 'controls')
    for (const id of screens) el(id).hidden = id !== page
    if (page === 'home') {
      el('personal').hidden = !this.high
      el('personal-score').textContent = this.high.toLocaleString('en-US')
    }
  }
  result(stats: Results) {
    const best = stats.score > this.high
    if (best) {
      this.high = stats.score
      save(bestKey, String(this.high))
    }
    el('grade').textContent = grade(stats)
    el('record').textContent = best ? 'New personal best' : 'Score'
    el('score').textContent = stats.score.toLocaleString('en-US')
    el('time').textContent = clock(stats.seconds, true)
    el('accuracy').textContent = accuracy(stats) + '%'
    el('cores').textContent = stats.cores + ' / ' + stats.kills
    el('chain').textContent = '×' + stats.high
    this.show('report')
  }
}
