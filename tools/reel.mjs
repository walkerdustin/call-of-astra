/** Export an uninterrupted 60 Hz input take with the actual HUD and Web Audio. */
import assert from 'node:assert/strict'
import { mkdir, writeFile, rename } from 'node:fs/promises'
import { inChrome } from './chrome.mjs'
import { color, encode } from './encode.mjs'

const draft = process.argv.includes('--draft')
const pistol = process.argv.includes('--pistol')
const title = pistol ? 'Shrike' : 'Gameplay'
const name = draft ? '.work/' + title.toLowerCase() + '.mp4' : 'release/Cold Start - ' + title + '.mp4'
const width = draft ? 960 : 1920,
  height = draft ? 540 : 1080
const fps = 60,
  totalFrames = pistol ? 1320 : 1305
const movie = '.work/footage.mp4',
  sound = '.work/console.f32'
const shots = new Set(
  pistol
    ? [
        41, 79, 86, 113, 154, 211, 224, 237, 269, 273, 275, 278, 279, 329, 439, 446, 537, 634, 687, 868, 897,
        899, 941, 982, 1002, 1008, 1013, 1034, 1074, 1149,
      ]
    : [
        20, 100, 184, 197, 208, 244, 326, 380, 410, 489, 534, 603, 731, 808, 828, 899, 941, 980, 1039, 1080,
        1089,
      ],
)
await mkdir('release', { recursive: true })
const { stats, frames } = await inChrome(
  async page => {
    await page.evaluate(async pistol => {
      const { Take } = await import('/tools/take.mjs')
      const run = pistol ? new (await import('/tools/shrike-take.mjs')).ShrikeRun(game) : undefined
      window.replay = new Take(game, true, run)
      await replay.start()
    }, pistol)
    const job = encode([
      '-f',
      'image2pipe',
      '-c:v',
      draft ? 'mjpeg' : 'png',
      '-framerate',
      String(fps),
      '-i',
      'pipe:0',
      '-vf',
      'scale=out_color_matrix=bt709:out_range=tv',
      '-c:v',
      'libx264',
      '-preset',
      draft ? 'veryfast' : 'slow',
      '-crf',
      draft ? '16' : '14',
      '-threads',
      '6',
      ...color,
      movie,
    ])
    const start = Date.now()
    let report = -1,
      stats,
      end
    try {
      for (let i = 0; i < totalFrames; i++) {
        let bytes = end
        if (report < 0) {
          const {
            image,
            done,
            stats: results,
            log,
          } = await page.evaluate(
            async format => {
              const frame = await replay.next(format)
              const gl = game.stage.renderer.getContext()
              if (gl.getError() !== 0) throw Error('WebGL error during capture')
              if (frame.done) {
                window.appear = document.getAnimations()
                for (const a of appear) {
                  a.pause()
                  a.currentTime = 0
                }
              }
              return frame
            },
            draft ? 'jpeg' : 'png',
          )
          if (done) {
            report = i
            stats = results
            await writeFile(
              pistol ? '.work/shrike-take.json' : '.work/take.json',
              JSON.stringify({ results, log }, null, 2),
            )
            console.log('Report at', i, 'frames', results)
          } else bytes = Buffer.from(image, 'base64')
        }
        if (report >= 0 && !end) {
          const elapsed = ((i - report) * 1000) / fps
          await page.evaluate(ms => {
            for (const a of appear) a.currentTime = ms
          }, elapsed)
          bytes = await page.screenshot(draft ? { type: 'jpeg', quality: 96 } : { type: 'png' })
          if (elapsed > 370) end = bytes
        }
        if (!draft && (shots.has(i) || i === totalFrames - 1))
          await writeFile((pistol ? '.work/pistol-' : '.work/live-') + i + '.png', bytes)
        await job.frame(bytes)
        if (i % 180 === 179) console.log(i + 1, 'frames', Math.round((Date.now() - start) / 100) / 10, 's')
      }
      assert.ok(report > 0 && report < totalFrames - fps, 'No complete report')
      assert.equal(stats.kills, 12)
      if (pistol) {
        assert.equal(stats.shots, 17)
        assert.equal(stats.hits, 17)
      }
    } finally {
      await job.finish()
    }
    const stereo = Buffer.from(await page.evaluate(() => replay.sound()), 'base64')
    assert.equal(stereo.length, 24 * 48000 * 2 * 4)
    await writeFile(sound, stereo)
    return { stats, frames: totalFrames }
  },
  { mode: 'capture', width, height },
)

const mux = encode([
  '-i',
  movie,
  '-f',
  'f32le',
  '-ar',
  '48000',
  '-ac',
  '2',
  '-i',
  sound,
  '-map',
  '0:v:0',
  '-map',
  '1:a:0',
  '-c:v',
  'copy',
  '-c:a',
  'aac',
  // Leave room for the very short pressure peaks after AAC decoding.
  ...(pistol ? ['-af', 'volume=-2.7dB'] : []),
  '-b:a',
  '288k',
  '-t',
  String(frames / fps),
  '-movflags',
  '+faststart',
  '-metadata',
  'title=ASTRA • Cold Start • ' + (pistol ? 'P-12 Shrike' : 'Flight deck 07'),
  '-metadata',
  'comment=Single scripted playthrough in desktop Chrome. Game visuals, HUD and Web Audio.',
  '.work/reel-final.mp4',
])
await mux.finish()
await rename('.work/reel-final.mp4', name)
console.log('Gameplay capture ready', name, frames / fps, 'seconds,', stats.kills, 'drones')
