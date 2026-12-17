// The action and end title are separate only to keep the slow 4K render
// reusable while tuning the score. The opening is copied from the full movie.
import { inChrome } from './chrome.mjs'
import { color, encode, ffmpeg, transfer } from './encode.mjs'
import { spawnSync } from 'node:child_process'
import { mkdir, writeFile, rename } from 'node:fs/promises'
import assert from 'node:assert/strict'

const draft = process.argv.includes('--draft')
const size = draft ? 'draft' : 'uhd'
const target = { mode: 'capture', width: draft ? 960 : 3840, height: draft ? 540 : 2160 }
const file = part => '.work/' + size + '-' + part

function frames(part) {
  return encode([
    '-f',
    'image2pipe',
    '-c:v',
    draft ? 'mjpeg' : 'png',
    '-framerate',
    '60',
    '-i',
    'pipe:0',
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
    file(part + '.mp4'),
  ])
}

async function action() {
  await inChrome(async page => {
    await page.evaluate(async () => {
      const { Sequence } = await import('/tools/sequence.mjs')
      window.take = new Sequence(game, true)
      await take.start(true)
    })
    const encoder = frames('action')
    const start = Date.now()
    const stills = new Set([0, 91, 148, 158, 250, 469, 568, 720, 728])
    try {
      for (let i = 0; i < 750; i++) {
        const data = await page.evaluate(async draft => {
          const canvas = await take.next(true, draft)
          if (game.stage.renderer.getContext().getError()) throw Error('WebGL error at frame ' + take.frame)
          return canvas.toDataURL(draft ? 'image/jpeg' : 'image/png', 0.963).split(',')[1]
        }, draft)
        const bytes = Buffer.from(data, 'base64')
        await encoder.frame(bytes)
        if (!draft && stills.has(i)) await writeFile(file('action-' + i + '.png'), bytes)
        if (i % 30 === 29) console.log('Action', i + 1, Math.round((Date.now() - start) / 100) / 10, 's')
      }
    } finally {
      await encoder.finish()
    }
    const run = await page.evaluate(() => ({ stats: game.drill.stats, shots: take.shots }))
    console.log(run.stats)
    assert.equal(run.stats.kills, 12)
    assert.equal(run.shots.at(-1)[0], 720)
    const audio = Buffer.from(await page.evaluate(() => take.sound()), 'base64')
    assert.equal(audio.length, 24 * 48000 * 2 * 4)
    await writeFile(file('take.json'), JSON.stringify(run, null, 2))
    await writeFile(file('stage.f32'), audio)
  }, target)
}

async function titles() {
  await inChrome(async page => {
    await page.evaluate(async () => {
      const { EndTitle } = await import('/tools/title.mjs')
      window.card = new EndTitle(game)
    })
    const encoder = frames('title')
    try {
      for (let i = 0; i < 150; i++) {
        const data = await page.evaluate(
          ([i, draft]) => {
            const canvas = card.draw(i / 60)
            if (game.stage.renderer.getContext().getError()) throw Error('Title render failure')
            return canvas.toDataURL(draft ? 'image/jpeg' : 'image/png', 0.963).split(',')[1]
          },
          [i, draft],
        )
        const bytes = Buffer.from(data, 'base64')
        await encoder.frame(bytes)
        if (!draft && i === 80) {
          await mkdir('release/Stills', { recursive: true })
          await writeFile('release/Stills/06 - Cold Start.png', bytes)
        }
        if (i % 30 === 29) console.log('Title', i + 1)
      }
    } finally {
      await encoder.finish()
    }
  }, target)
}

function execute(command, args) {
  const result = spawnSync(command, args, { windowsHide: true, stdio: 'inherit' })
  if (result.error) throw result.error
  if (result.status !== 0) throw Error(command + ' exited with ' + result.status)
}
const media = (...args) => execute(ffmpeg, ['-hide_banner', '-v', 'error', '-y', ...args])
async function finish() {
  execute(process.execPath, ['tools/python.mjs', 'tools/trailer_mix.py', size])
  const opening = 'release/Cold Start - Hook 4K.mp4'
  const out = draft ? '.work/trailer.mp4' : '.work/trailer-uhd.mp4'
  const intro = draft
    ? ['-vf', 'scale=960:540:flags=lanczos', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '16', ...color]
    : ['-c:v', 'copy']
  media('-i', opening, '-an', ...intro, file('lead.mp4'))
  // All three streams have the same size, rate, profile and timebase. Copy
  // the compressed frames into a single movie without a second 4K encode.
  media(
    '-f',
    'concat',
    '-safe',
    '1',
    '-i',
    file('cuts.txt'),
    '-i',
    file('mix.wav'),
    '-map',
    '0:v',
    '-map',
    '1:a',
    '-c:v',
    'copy',
    ...transfer,
    '-c:a',
    'aac',
    '-b:a',
    '384k',
    '-ar',
    '48000',
    '-movflags',
    '+faststart',
    '-metadata',
    'title=ASTRA • Cold Start',
    '-metadata',
    'comment=In-engine opening and one continuous scripted run in Chrome.',
    out,
  )
  if (draft) return
  const master = '.work/trailer-hd.mp4'
  media(
    '-i',
    out,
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
    master,
  )
  await rename(out, 'release/Cold Start - Trailer 4K.mp4')
  await rename(master, 'release/Cold Start - Trailer 1080p.mp4')
  console.log('Trailer exports complete')
}

await mkdir('.work', { recursive: true })
await mkdir('release', { recursive: true })
const step = process.argv.find(s => ['action', 'titles', 'mix'].includes(s))
if (!step || step === 'action') await action()
if (!step || step === 'titles') await titles()
if (!step || step === 'mix') {
  const cuts = ['lead', 'action', 'title'].map(part => 'file ' + size + '-' + part + '.mp4').join('\n') + '\n'
  await writeFile(file('cuts.txt'), cuts)
  await finish()
}
