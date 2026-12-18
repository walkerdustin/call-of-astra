import test from 'node:test'
import assert from 'node:assert/strict'
import { Quality, cost, ladder, touchTop } from '../src/quality.ts'

/** Simulate a device. `unit` is the frame time of a step whose relative cost
 * is 1. With vsync, a frame waits for the next refresh. The GPU timer reports
 * the true GPU time when `timer` is set. */
function run(quality, { unit, refresh = 1000 / 60, cpu = 0, timer = false, seconds = 30, from = 0 }) {
  const levels = []
  let now = from
  const end = from + seconds * 1000
  while (now < end) {
    const gpu = unit * cost(quality.level)
    const work = Math.max(gpu, cpu)
    const interval = Math.ceil(work / refresh - 1e-9) * refresh
    now += interval
    if (quality.observe(now, interval, timer ? gpu : undefined)) levels.push(quality.index)
  }
  return { levels, now }
}

test('a startup benchmark picks the highest step that fits 60 fps', () => {
  const q = new Quality()
  q.calibrate(7.5)
  assert.equal(q.index, ladder.length - 1)
  q.calibrate(30)
  assert.ok(q.index > 0 && q.index < 5, 'A slow device starts well below the top')
  assert.ok(30 * (cost(q.level) / cost(ladder.at(-1))) <= 1000 / 60 / 1.2)
  q.calibrate(400)
  assert.equal(q.index, 0)
  const phone = new Quality(touchTop)
  phone.calibrate(3)
  assert.equal(phone.index, touchTop)
  assert.equal(phone.level.scale, 1)
})

test('with a GPU timer it settles on the best step that holds 60 fps', () => {
  // Full quality would take 22 ms on this GPU.
  const unit = 22 / cost(ladder.at(-1))
  const q = new Quality()
  run(q, { unit, timer: true, refresh: 1000 / 144, seconds: 40 })
  const settled = unit * cost(q.level)
  assert.ok(settled <= 0.86 * (1000 / 60), `Settled at ${settled} ms`)
  const next = unit * cost(ladder[q.index + 1])
  assert.ok(next > 0.72 * (1000 / 60), 'One more step would have left too little headroom')
  // Nothing moves once settled.
  assert.deepEqual(run(q, { unit, timer: true, refresh: 1000 / 144, from: 60000 }).levels, [])
})

test('it climbs back to full quality when the load eases', () => {
  const q = new Quality()
  q.index = 0
  const { levels } = run(q, { unit: 4, timer: true, refresh: 1000 / 144, seconds: 40 })
  assert.equal(q.index, ladder.length - 1)
  assert.deepEqual(levels, [1, 2, 3, 4, 5, 6, 7, 8], 'One step at a time')
})

test('without a timer a 60 Hz display steps down on dropped frames', () => {
  const unit = 26 / cost(ladder.at(-1))
  const q = new Quality()
  const { levels } = run(q, { unit, seconds: 8 })
  assert.ok(levels.length && levels.at(-1) < ladder.length - 1)
  assert.ok(unit * cost(q.level) <= 1000 / 60, 'Frames fit the refresh again')
})

test('at 60 Hz vsync it probes upward and backs off after a failed probe', () => {
  // The device can run step 6 within 16.7 ms but not step 7.
  const unit = 16 / cost(ladder[6])
  const q = new Quality()
  q.index = 4
  const first = run(q, { unit, seconds: 60 })
  assert.deepEqual(first.levels, [5, 6, 7, 6], 'Climbed while frames held 60, then a probe to step 7 failed')
  // The failed step becomes a ceiling for a while, so it isn't retried at once.
  const quiet = run(q, { unit, seconds: 35, from: first.now })
  assert.deepEqual(quiet.levels, [])
  assert.equal(q.index, 6)
})
test('a high-refresh display proves headroom without probing', () => {
  const q = new Quality()
  q.index = 2
  const { levels } = run(q, { unit: 3, refresh: 1000 / 144, seconds: 30 })
  assert.equal(q.index, ladder.length - 1)
  assert.deepEqual(levels, [3, 4, 5, 6, 7, 8])
})

test('when the CPU limits frames it stops lowering resolution', () => {
  const q = new Quality()
  const { levels } = run(q, { unit: 4, cpu: 24, seconds: 15 })
  assert.deepEqual(levels, [5, 2, 8], 'Two steps down showed no gain, so the controller restored full quality')
  assert.deepEqual(run(q, { unit: 4, cpu: 24, seconds: 45, from: 15000 }).levels, [], 'and holds it')
})

test('a CPU-limited device that reaches the lowest step still gets its picture back', () => {
  const q = new Quality()
  q.index = 3
  const { levels } = run(q, { unit: 3, cpu: 40, seconds: 15 })
  assert.deepEqual(levels, [0, 3])
})

test('with a GPU timer, CPU-limited frames leave the picture alone', () => {
  const q = new Quality()
  assert.deepEqual(run(q, { unit: 4, cpu: 24, timer: true, seconds: 30 }).levels, [])
  assert.equal(q.index, ladder.length - 1)
})

test('the opening may lower quality but never raises it', () => {
  const q = new Quality()
  q.index = 3
  let now = 0
  for (let i = 0; i < 1200; i++) assert.equal(q.observe((now += 1000 / 144), 1000 / 144, 2, false), false)
  assert.equal(q.index, 3)
})
