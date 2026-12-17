import { clamp } from './math.ts'

/** Shape-preserving Hermite curves on a shared, irregular timeline. A
 * key at a direction reversal has zero slope, avoiding overshoot when
 * reaching for a surface or passing through the inspection port. */
export function track(...keys: number[][]) {
  if (keys.length < 2 || keys[0].length < 2) throw Error('An animation track requires two or more keys')
  const values = keys[0].slice(1)
  const last = keys.length - 1
  const slopes = keys.map((k, i) => {
    const prev = keys[i - 1],
      next = keys[i + 1]
    if (k.length !== values.length + 1 || !k.every(Number.isFinite) || (prev && prev[0] >= k[0]))
      throw Error('Invalid animation key')
    return k.map((v, j) => {
      if (!prev || !next) return 0
      const a = (v - prev[j]) / (k[0] - prev[0])
      const b = (next[j] - v) / (next[0] - k[0])
      return a * b > 0 ? (2 * a * b) / (a + b) : 0
    })
  })
  // Callers unpack the channels immediately. Reuse the sample buffer.
  return (time: number) => {
    let i = 0
    while (i < last - 1 && time > keys[i + 1][0]) i++
    const a = keys[i],
      b = keys[i + 1]
    const len = b[0] - a[0],
      u = clamp((time - a[0]) / len),
      k = 1 - u
    const f = u * u * (3 - 2 * u)
    for (let j = 1; j < a.length; j++) {
      // Preserve exact end poses when clamped beyond the last key.
      values[j - 1] =
        u === 1 ? b[j] : a[j] + (b[j] - a[j]) * f + len * k * u * (k * slopes[i][j] - u * slopes[i + 1][j])
    }
    return values
  }
}
