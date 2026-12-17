/** Capture the actual in-game opening. No pre-rendered video is used in play. */
import { introSeconds } from '../src/shared.ts'
import { color, encode } from './encode.mjs'
import { existsSync } from 'node:fs'
import { mkdir, writeFile, copyFile, rename } from 'node:fs/promises'
import { inChrome } from './chrome.mjs'

const master = existsSync('.work/intro.wav') ? '.work/intro.wav' : 'public/audio/intro.ogg'
const draft = process.argv.includes('--draft')
const stills = process.argv.includes('--stills')
const output = draft ? '.work/opening.mp4' : 'release/Cold Start - Hook 4K.mp4'
// Publish complete files so the last playable export remains available during the render.
const stageMovie = draft ? output : '.work/opening-uhd.mp4'
const width = draft ? 1280 : 1920,
  height = draft ? 720 : 1080,
  scale = draft ? 1 : 2
const subframes = draft ? 3 : 8
const frames = introSeconds * 60
const keyFrames = [46, 96, 164, 196, 252, 333, 365, 433, 474, 487, 552, 602, frames - 1]
await mkdir('release', { recursive: true })
async function downscale() {
  const job = encode([
    '-i',
    stageMovie,
    '-vf',
    'scale=1920:1080:flags=lanczos:in_color_matrix=bt709:out_color_matrix=bt709',
    '-c:v',
    'libx264',
    '-preset',
    'slow',
    '-crf',
    '14',
    '-threads',
    '6',
    ...color,
    '-c:a',
    'copy',
    '.work/opening-hd.mp4',
  ])
  await job.finish()
}

await inChrome(
  async page => {
    await page.evaluate(async scale => {
      const { Exposure } = await import('/src/exposure.ts')
      window.exposure = new Exposure(game, scale)
    }, scale)
    const encoder = stills
      ? null
      : encode([
          '-f',
          'image2pipe',
          '-c:v',
          draft ? 'mjpeg' : 'png',
          '-framerate',
          '60',
          '-i',
          'pipe:0',
          '-i',
          master,
          '-map',
          '0:v',
          '-map',
          '1:a',
          '-t',
          String(introSeconds),
          '-vf',
          'scale=out_color_matrix=bt709:out_range=tv',
          '-c:v',
          'libx264',
          '-threads',
          '6',
          '-preset',
          draft ? 'veryfast' : 'slow',
          '-crf',
          draft ? '16' : '13',
          ...color,
          '-c:a',
          'aac',
          '-b:a',
          '288k',
          '-ar',
          '48000',
          '-metadata',
          'title=ASTRA • Cold Start',
          '-metadata',
          'comment=Flight deck 07 • In-engine opening',
          stageMovie,
        ])
    const start = Date.now()
    try {
      const indices = stills ? keyFrames : Array.from({ length: frames }, (_, i) => i)
      for (const i of indices) {
        const encoded = await page.evaluate(
          ([i, n, fast]) => {
            const canvas = exposure.film(i, n)
            const gl = game.stage.renderer.getContext()
            if (gl.getError() !== 0) throw Error('WebGL error at frame ' + i)
            const data = canvas.toDataURL(fast ? 'image/jpeg' : 'image/png', 0.96)
            return data.slice(data.indexOf(',') + 1)
          },
          [i, subframes, draft],
        )
        const bytes = Buffer.from(encoded, 'base64')
        if (keyFrames.includes(i)) await writeFile('.work/hook-' + i + '.' + (draft ? 'jpg' : 'png'), bytes)
        if (encoder) await encoder.frame(bytes)
        if (i % 30 === 29 || stills)
          console.log('Frame', i + 1, Math.round((Date.now() - start) / 100) / 10, 's')
      }
    } finally {
      if (encoder) await encoder.finish()
    }
  },
  { width, height, mode: 'capture' },
)
if (!draft && !stills) {
  await downscale()
  await rename(stageMovie, output)
  await rename('.work/opening-hd.mp4', 'release/Cold Start - Hook 1080p.mp4')
  if (master.endsWith('.wav')) await copyFile(master, 'release/Cold Start - Hook.wav')
}
if (!stills) console.log('Opening clip ready', output)
