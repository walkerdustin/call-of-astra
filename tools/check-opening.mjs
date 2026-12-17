/** Scrub the actual director in Chrome, then check the first playable frame.
 * This uses the Vite development entry to inspect the running scene. */
import assert from 'node:assert/strict'
import { inChrome } from './chrome.mjs'

const result = await inChrome(
  async page =>
    page.evaluate(async () => {
      const { checkOpening } = await import('/tools/scene-checks.mjs')
      return checkOpening(game)
    }),
  { mode: 'capture', width: 1280, height: 720 },
)
console.log(result)
assert.equal(result.duration, 10)
