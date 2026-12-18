/** Start on the iris, hand off directly to a continuous dual-weapon run
 * and hold on the actual results screen. All times are on a 60 Hz clock. */
import assert from 'node:assert/strict'
import { randomUUID } from 'node:crypto'
import { mkdir, readFile, writeFile, rename } from 'node:fs/promises'
import { existsSync } from 'node:fs'
import { spawnSync } from 'node:child_process'
import { basename } from 'node:path'
import { createCanvas, loadImage } from '@napi-rs/canvas'
import { introSeconds } from '../src/shared.ts'
import { inChrome } from './chrome.mjs'
import { color, encode, ffmpeg, transfer } from './encode.mjs'

const draft = process.argv.includes('--draft')
const mixOnly = process.argv.includes('--mix')
const fps = 60,
  frames = 1710,
  duration = introSeconds + frames / fps
const width = draft ? 960 : 3840,
  height = (width * 9) / 16
const prefix = draft ? 'preview' : 'full'
const file = part => '.work/' + prefix + '-showcase-' + part
const variants = draft ? ['draft'] : ['1080p', '4K']
const opening = 'release/Cold Start - Hook 4K.mp4'
const reportAt = 1612
const rgbaBytes = width * height * 4
assert.ok(duration <= 40)
assert.ok(existsSync(opening), 'Run npm run film first to render the opening.')
await mkdir('.work', { recursive: true })
await mkdir('release', { recursive: true })

function execute(command, args) {
  const proc = spawnSync(command, args, { windowsHide: true, stdio: 'inherit' })
  if (proc.error) throw proc.error
  if (proc.status !== 0) throw Error(command + ' exited with ' + proc.status)
}
const media = (...args) => execute(ffmpeg, ['-hide_banner', '-v', 'error', '-y', ...args])

// The 4K and 1080p streams come from the same uncompressed frames. Bound
// short peaks from the blast and the flying debris for desktop playback.
function video(id) {
  const uhd = id === '4K'
  return [
    '-an',
    '-c:v',
    'libx264',
    '-preset',
    draft ? 'veryfast' : 'medium',
    '-crf',
    draft ? '16' : uhd ? '16' : '15',
    '-threads',
    uhd ? '7' : '4',
    '-maxrate',
    uhd ? '76M' : '32M',
    '-bufsize',
    uhd ? '84M' : '38M',
    '-g',
    '120',
    '-fps_mode',
    'passthrough',
    ...color,
  ]
}
function feed() {
  const base =
    'scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setsar=1,fade=t=out:s=' + (frames - 18) + ':n=17'
  const output = draft
    ? ['-vf', base, ...video('draft'), file('draft.mp4')]
    : [
        '-filter_complex_threads',
        '3',
        '-filter_complex',
        '[0:v]' +
          base +
          ',split=2[uhd][a];[a]scale=1920:1080:flags=lanczos:in_color_matrix=bt709:out_color_matrix=bt709[hd]',
        '-map',
        '[uhd]',
        ...video('4K'),
        file('4K.mp4'),
        '-map',
        '[hd]',
        ...video('1080p'),
        file('1080p.mp4'),
      ]
  return encode([
    '-f',
    'rawvideo',
    '-pix_fmt',
    'rgba',
    '-s',
    width + 'x' + height,
    '-framerate',
    String(fps),
    '-i',
    'pipe:0',
    ...output,
  ])
}

function review({ stats, notes, report }) {
  assert.equal(report, reportAt)
  assert.deepEqual([stats.kills, stats.cores, stats.hits, stats.shots], [12, 12, 20, 20])
  assert.ok(stats.score >= 3075)
  for (const name of ['kestrel', 'shrike']) {
    const shots = notes.shots.filter(row => row[1] === name)
    assert.ok(
      shots.some(row => row[3] === 1) && shots.some(row => row[3] === 0),
      name + ' missing ADS or hip fire',
    )
    for (const action of ['inspect', 'reloads', 'sprint'])
      assert.ok(
        notes[action].some(row => row[1] === name),
        name + ' missing ' + action,
      )
  }
  assert.deepEqual(
    notes.reloads.map(r => r[2]),
    [27, 11, 0],
  )
  console.log('Passed both inspections, sprints, sighted shots, hip shots and three reloads.', stats)
}

async function action() {
  // Raw RGBA goes straight from our isolated Chrome profile to the encoder
  // on the harness's loopback connection. No intermediate frame directory.
  const path = '/take-' + randomUUID()
  let job,
    received = 0,
    failure
  const stream = {
    name: 'capture-frames',
    configureServer(server) {
      server.middlewares.use(path, async (req, res) => {
        if (
          !job ||
          req.method !== 'POST' ||
          req.headers.origin !== 'http://' + req.headers.host ||
          Number(req.headers['content-length']) !== rgbaBytes ||
          req.headers['x-frame'] !== String(received)
        ) {
          res.writeHead(400).end()
          return
        }
        try {
          const chunks = []
          for await (const chunk of req) chunks.push(chunk)
          const data = Buffer.concat(chunks)
          assert.equal(data.length, rgbaBytes)
          await job.frame(data)
          received++
          res.writeHead(204).end()
        } catch (e) {
          failure = e
          res.writeHead(500).end()
        }
      })
    },
  }
  await inChrome(
    async page => {
      await page.evaluate(async () => {
        const { Showcase } = await import('/tools/showcase-take.mjs')
        window.take = new Showcase(game, true)
        await take.start(true)
      })
      const start = Date.now()
      const composite = createCanvas(width, height).getContext('2d')
      let report = -1,
        last
      job = feed()
      try {
        for (let i = 0; i < frames; i++) {
          if (report < 0) {
            const done = await page.evaluate(
              async ([i, path, draft]) => {
                const canvas = await take.next(true, draft)
                if (game.stage.renderer.getContext().getError()) throw Error('WebGL error at ' + i)
                if (!canvas) {
                  await window.sending
                  window.appear = document.getAnimations()
                  for (const animation of appear) {
                    animation.pause()
                    animation.currentTime = 0
                  }
                  return true
                }
                // A Blob keeps pixel payloads out of the DevTools protocol.
                // Allow one upload to overlap the next render, never reordering.
                const body = new Blob([take.g.getImageData(0, 0, canvas.width, canvas.height).data])
                await window.sending
                window.sending = fetch(path, { method: 'POST', headers: { 'X-Frame': String(i) }, body }).then(
                  res => {
                    if (!res.ok) throw Error('Frame transfer failed at ' + i)
                  },
                )
                return false
              },
              [i, path, draft],
            )
            if (done) report = i
          }
          if (report >= 0) {
            if (!last || i - report <= 23) {
              await page.evaluate(
                t => {
                  for (const a of appear) a.currentTime = t
                },
                ((i - report) * 1000) / fps,
              )
              const png = await page.screenshot()
              composite.drawImage(await loadImage(png), 0, 0)
              last = Buffer.from(composite.getImageData(0, 0, width, height).data.buffer)
            }
            await job.frame(last)
          }
          if (i === 2 || (i + 1) % 120 === 0)
            console.log('Frames', i + 1, '/', frames, 'in', Math.round((Date.now() - start) / 100) / 10, 's')
        }
        assert.equal(received, report)
      } catch (e) {
        throw failure ?? e
      } finally {
        await job.finish()
      }
      const run = await page.evaluate(() => ({ stats: game.drill.stats, notes: take.notes }))
      run.report = report
      await writeFile(file('run.json'), JSON.stringify(run, null, 2))
      review(run)
      const raw = Buffer.from(await page.evaluate(() => take.sound()), 'base64')
      assert.equal(raw.length, 30 * 48000 * 2 * 4)
      await writeFile(file('stage.f32'), raw)
    },
    { mode: 'capture', width, height, plugins: [stream] },
  )
}

async function finish() {
  const audio = file('mix.m4a')
  execute(process.execPath, [
    'tools/python.mjs',
    'tools/showcase_mix.py',
    file('stage.f32'),
    file('mix.wav'),
    String(introSeconds * 48000),
    String((frames * 48000) / fps),
  ])
  media('-i', file('mix.wav'), '-c:a', 'aac', '-b:a', '352k', '-ar', '48000', audio)
  for (const id of variants) {
    const pre = file(id + '-intro.mp4')
    const filter =
      id === '4K'
        ? 'setsar=1'
        : 'scale=' +
          (draft ? 960 : 1920) +
          ':-2:flags=lanczos:in_color_matrix=bt709:out_color_matrix=bt709,setsar=1'
    if (!mixOnly || !existsSync(pre) || process.argv.includes('--intro'))
      media('-i', opening, '-vf', filter, ...video(id), pre)
    const cuts = file(id + '.txt')
    await writeFile(cuts, [pre, file(id + '.mp4')].map(p => 'file ' + basename(p)).join('\n') + '\n')
    const output = file(id + '-complete.mp4')
    media(
      '-f',
      'concat',
      '-safe',
      '1',
      '-i',
      cuts,
      '-i',
      audio,
      '-map',
      '0:v:0',
      '-map',
      '1:a:0',
      '-c',
      'copy',
      ...transfer,
      '-movflags',
      '+faststart',
      '-metadata',
      'title=ASTRA • Cold Start • Gameplay Showcase',
      '-metadata',
      'comment=In-engine opening followed by one continuous scripted trial in Chrome. Game audio and scoring.',
      output,
    )
    const path = draft ? '.work/showcase.mp4' : 'release/Cold Start - Showcase ' + id + '.mp4'
    await rename(output, path)
    console.log(path, duration, 'seconds')
  }
}
if (!mixOnly) await action()
else review(JSON.parse(await readFile(file('run.json'), 'utf8')))
await finish()
