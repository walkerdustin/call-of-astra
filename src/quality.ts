/** Adaptive render quality. The controller moves along a ladder of render
 * resolutions and floor reflections to hold at least about 60 fps, and climbs
 * back when the device has headroom. It has no DOM dependencies so Node tests
 * can drive it with synthetic frame times.
 */
export interface Level {
  scale: number
  reflection: boolean
}

// Each step costs more than the one below. Reflections go before the
// resolution drops under 100%.
export const ladder: readonly Level[] = [
  { scale: 0.5, reflection: false },
  { scale: 0.6, reflection: false },
  { scale: 0.7, reflection: false },
  { scale: 0.8, reflection: false },
  { scale: 0.9, reflection: false },
  { scale: 1, reflection: false },
  { scale: 1, reflection: true },
  { scale: 1.1, reflection: true },
  { scale: 1.2, reflection: true },
]
// Phones stop at 100% with reflections. Stage caps their pixel count too.
export const touchTop = 6

const frame = 1000 / 60
// A window whose mean frame interval exceeds this is below about 55 fps.
const slowInterval = 18.2
const gpuHigh = 0.86 * frame
// The next step up must be predicted to fit in this, so one step doesn't
// immediately trigger a step back down.
const roomy = 0.72 * frame
const settle = 400
const windowLength = 1000
const upDelay = 2500
const ceilingReset = 90000

/** Relative frame cost, fitted on a GTX 1070 at 1080p: about 30% is fixed
 * (geometry, shadows and simulation), the rest follows the pixel count, and
 * the floor reflection adds about 15%. */
export function cost(level: Level) {
  return 0.3 + 0.7 * (level.scale / 1.2) ** 2 + (level.reflection ? 0.15 : 0)
}

export class Quality {
  readonly top: number
  index: number
  private ceiling: number
  private ceilingAt = 0
  private intervals: number[] = []
  private gpu: number[] = []
  private start = -1
  private changed = -Infinity
  // A step taken without proof of headroom, on a display whose vsync hides it.
  private probe = -1
  private probeWait = 4000
  // The slow window that started a run of steps down, where the run began,
  // and whether a step in it already failed to help.
  private lastDown?: { mean: number; from: number; misses: number; expect: number }
  private holdUntil = -Infinity
  private holdTime = 60000

  constructor(top = ladder.length - 1) {
    this.top = this.index = this.ceiling = top
  }
  get level() {
    return ladder[this.index]
  }

  /** Pick a starting step from a synchronous benchmark of the top step. The
   * time includes CPU and GPU in series, so the guess errs low. */
  calibrate(ms: number) {
    let i = this.top
    while (i > 0 && this.predict(ms, i, this.top) > 0.8 * frame) i--
    this.index = i
  }

  /** Forget the open window, e.g. after a pause or a resize. */
  reset() {
    this.intervals.length = this.gpu.length = 0
    this.start = -1
  }

  /** Record one displayed frame. Returns true when the level changed. */
  observe(now: number, interval: number, gpuMs?: number, allowUp = true) {
    if (interval > 100 || now - this.changed < settle) {
      this.reset()
      return false
    }
    if (this.start < 0) this.start = now
    this.intervals.push(interval)
    if (gpuMs !== undefined && gpuMs > 0 && gpuMs < 500) this.gpu.push(gpuMs)
    if (now - this.start < windowLength || this.intervals.length < 20) return false
    const sorted = this.intervals.toSorted((a, b) => a - b)
    const mean = sorted.reduce((a, b) => a + b) / sorted.length
    const refresh = sorted[Math.floor(sorted.length * 0.1)]
    const gpu =
      this.gpu.length > sorted.length / 2 ? this.gpu.reduce((a, b) => a + b) / this.gpu.length : undefined
    this.reset()
    return this.decide(now, mean, refresh, gpu, allowUp)
  }

  private predict(load: number, to: number, from = this.index) {
    return (load * cost(ladder[to])) / cost(ladder[from])
  }

  private set(now: number, index: number) {
    if (index === this.index) return false
    this.index = index
    this.changed = now
    this.probe = -1
    return true
  }

  private decide(now: number, mean: number, refresh: number, gpu: number | undefined, allowUp: boolean) {
    if (this.ceiling < this.top && now - this.ceilingAt > ceilingReset) {
      // Conditions change, e.g. a phone cools down. Allow another try.
      this.ceiling++
      this.ceilingAt = now
    }
    // With a timer, slow frames and a quiet GPU mean the CPU is the limit,
    // which resolution can't fix.
    const slow = gpu !== undefined ? gpu > gpuHigh : mean > slowInterval
    if (slow) {
      if (this.probe === this.index) {
        // The trial step was too much. Return, and wait longer before the next.
        this.ceiling = this.index - 1
        this.ceilingAt = now
        this.probeWait = Math.min(this.probeWait * 2, 60000)
        return this.set(now, this.index - 1)
      }
      if (now < this.holdUntil) return false
      // Resolution only relieves the GPU. If two steps down in a row didn't
      // shorten frames, something else limits the device, such as the CPU or a
      // battery saver. Restore the picture and leave it alone, for longer each time.
      // One miss isn't proof: 60 Hz vsync rounds every slow frame to 33 ms,
      // unless there is no lower step left to try.
      const last = this.lastDown
      // A step counts if it delivered at least half of the predicted saving.
      const gain = !last || gpu !== undefined || mean <= last.mean * (1 - (1 - last.expect) / 2)
      if (!gain && (last.misses || this.index === 0)) {
        this.lastDown = undefined
        this.holdUntil = now + this.holdTime
        this.holdTime = Math.min(this.holdTime * 2, 600000)
        return this.set(now, last.from)
      }
      if (this.index === 0) return false
      const load = gpu ?? mean
      let target = this.index - 1
      while (target > Math.max(0, this.index - 3) && this.predict(load, target) > 0.8 * frame) target--
      const expect = cost(ladder[target]) / cost(this.level)
      // After a miss, compare against the window that began the run, so the
      // expected saving compounds.
      this.lastDown = gain
        ? { mean, from: this.index, misses: 0, expect }
        : { ...last, misses: 1, expect: last.expect * expect }
      return this.set(now, target)
    }
    this.lastDown = undefined
    if (!allowUp || this.index >= this.ceiling || now - this.changed < upDelay) return false
    const load = gpu ?? mean
    if (this.predict(load, this.index + 1) <= roomy) return this.set(now, this.index + 1)
    // At vsync the true cost is hidden below the refresh interval. Try one
    // step now and then, and step back if it drops frames.
    const atSync = gpu === undefined && mean < refresh * 1.08
    if (!atSync || now - this.changed < this.probeWait) return false
    this.set(now, this.index + 1)
    this.probe = this.index
    return true
  }
}

type TimerQuery = { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number }

/** GPU time per frame from EXT_disjoint_timer_query_webgl2. Results arrive a
 * few frames late. Tile-based phone GPUs report unreliable times, so the game
 * only uses this on desktop. */
export class GpuTimer {
  private gl: WebGL2RenderingContext
  private ext: TimerQuery | null
  private pending: WebGLQuery[] = []
  private active: WebGLQuery | null = null
  constructor(gl: WebGL2RenderingContext) {
    this.gl = gl
    this.ext = gl.getExtension('EXT_disjoint_timer_query_webgl2') as TimerQuery | null
  }
  begin() {
    if (!this.ext || this.active || this.pending.length > 5) return
    this.active = this.gl.createQuery()
    this.gl.beginQuery(this.ext.TIME_ELAPSED_EXT, this.active)
  }
  end() {
    if (!this.ext || !this.active) return
    this.gl.endQuery(this.ext.TIME_ELAPSED_EXT)
    this.pending.push(this.active)
    this.active = null
  }
  /** The newest completed measurement in milliseconds, if any. */
  read() {
    const { gl, ext } = this
    let result: number | undefined
    while (ext && this.pending.length) {
      const query = this.pending[0]
      if (!gl.getQueryParameter(query, gl.QUERY_RESULT_AVAILABLE)) break
      const disjoint = gl.getParameter(ext.GPU_DISJOINT_EXT)
      const ns = gl.getQueryParameter(query, gl.QUERY_RESULT) as number
      gl.deleteQuery(query)
      this.pending.shift()
      if (!disjoint) result = ns / 1e6
    }
    return result
  }
}
