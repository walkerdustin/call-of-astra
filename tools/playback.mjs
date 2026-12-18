// Run separately from the GPU tests. Preload each film before starting it
// so seeking the browser's built-in file viewer cannot double count frames.
import { introSeconds } from '../src/shared.ts'
import { chromium } from 'playwright-core'
import assert from 'node:assert/strict'
import { mkdir, writeFile } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

const showcase = [
  ['Showcase 1080p', 1920, introSeconds + 28.5],
  ['Showcase 4K', 3840, introSeconds + 28.5],
]
const files = process.argv.includes('--showcase-only')
  ? showcase
  : [
      ['Trailer 4K', 3840, introSeconds + 15],
      ['Hook 4K', 3840, introSeconds],
      ['Trailer 1080p', 1920, introSeconds + 15],
      ['Hook 1080p', 1920, introSeconds],
      ['Gameplay', 1920, 21.75],
      ['Shrike', 1920, 22],
      ...showcase,
    ]
const screen = '.work/showreel.html'
await mkdir('.work', { recursive: true })
await writeFile(
  screen,
  '<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#000}video{display:block;width:100%;height:auto}</style><video muted playsinline preload="auto"></video>',
)
const results = {}
const browser = await chromium.launch({
  channel: 'chrome',
  headless: true,
  args: ['--enable-gpu', '--mute-audio', '--disable-renderer-backgrounding'],
})
try {
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 } })
  await page.goto(pathToFileURL(resolve(screen)).href)
  for (const [name, width, duration] of files) {
    const src = pathToFileURL(resolve('release/Cold Start - ' + name + '.mp4')).href
    const frames = await page.evaluate(async src => {
      const v = document.querySelector('video')
      const loaded = new Promise((resolve, reject) => {
        v.oncanplaythrough = resolve
        v.onerror = () => reject(Error(v.error?.message))
        v.src = src
      })
      const timeout = new Promise((_, reject) =>
        setTimeout(() => reject(Error('No playback at ' + v.currentTime)), 50000),
      )
      await Promise.race([timeout, loaded])
      const end = new Promise((resolve, reject) => {
        v.onended = resolve
        v.onerror = () => reject(Error(v.error?.message))
      })
      const begin = performance.now()
      const over = []
      const sample = setInterval(() => {
        const n = v.getVideoPlaybackQuality().droppedVideoFrames
        if (n > (over.at(-1)?.[1] ?? 0)) over.push([+v.currentTime.toFixed(2), n])
      }, 125)
      await v.play()
      await Promise.race([end, timeout])
      clearInterval(sample)
      const quality = v.getVideoPlaybackQuality()
      return {
        duration: v.duration,
        width: v.videoWidth,
        height: v.videoHeight,
        frames: quality.totalVideoFrames,
        dropped: quality.droppedVideoFrames,
        elapsed: Math.round(performance.now() - begin),
        over,
      }
    }, src)
    console.log(name, JSON.stringify(frames))
    assert.equal(frames.width, width)
    assert.equal(frames.height, (width * 9) / 16)
    assert.ok(Math.abs(frames.duration - duration) < 0.001)
    assert.ok(frames.frames >= duration * 60 - 1)
    results[name] = frames
  }
  const file = files === showcase ? 'showcase-playback' : 'playback'
  await writeFile('.work/' + file + '.json', JSON.stringify(results, null, 2))
} finally {
  await browser.close()
}
