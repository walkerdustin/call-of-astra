import test from 'node:test'
import assert from 'node:assert/strict'
import { track } from '../src/track.ts'

test('the approach rail stays between uneven keys and holds at each end', () => {
  const keys = [
    [0, 12, -0.3],
    [0.17, 13, 0.1],
    [0.81, 14, -0.3],
    [0.87, 14, -0.221],
    [1.13, 18, 0.62],
    [1.74, 16, 0.21],
  ]
  const path = track(...keys)
  assert.deepEqual(path(-1), keys[0].slice(1))
  assert.deepEqual(path(2), keys.at(-1).slice(1))
  for (let i = 1; i < keys.length; i++) {
    const a = keys[i - 1],
      b = keys[i]
    for (let n = 0; n <= 250; n++) {
      const row = path(a[0] + ((b[0] - a[0]) * n) / 250)
      for (let j = 0; j < row.length; j++) {
        const min = Math.min(a[j + 1], b[j + 1]),
          max = Math.max(a[j + 1], b[j + 1])
        assert.ok(row[j] >= min - 1e-10 && row[j] <= max + 1e-10)
      }
    }
  }
})

test('camera velocity remains continuous at keys and reaches zero at reversals', () => {
  const keys = [
    [0, 1],
    [0.56, 2],
    [0.651, 3],
    [0.953, 5],
    [1.234, 2],
  ]
  const rail = track(...keys)
  const h = 1e-7
  for (const [t, value] of keys) {
    const left = (value - rail(t - h)[0]) / h
    const right = (rail(t + h)[0] - value) / h
    assert.ok(Math.abs(left - right) < 0.0001)
    if (t === 0.953) assert.ok(Math.abs(left) < 0.0001)
  }
  assert.throws(() => track([0, 2], [0, 4]), /Invalid animation key/)
  assert.throws(() => track([1, 4], [2, 1, 3]), /Invalid animation key/)
})
