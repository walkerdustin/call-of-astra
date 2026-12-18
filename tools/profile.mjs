// Synchronous readback at the end of each batch makes this a renderer
// throughput test. It is not a measurement of a user's displayed framerate.
import { inChrome } from './chrome.mjs'
import { writeFile } from 'node:fs/promises'
const result = await inChrome(
  async page =>
    page.evaluate(async () => {
      const { stage, director, drill } = game
      const { introSeconds, opening } = await import('/src/shared.ts')
      const gl = stage.renderer.getContext()
      const debug = gl.getExtension('WEBGL_debug_renderer_info')
      const pixel = new Uint8Array(4)
      const wait = () => new Promise(r => requestAnimationFrame(r))
      const flush = () => gl.readPixels(8, 8, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixel)
      const idle = {
        dx: 0,
        dy: 0,
        side: 0,
        ahead: 0,
        run: false,
        jump: false,
        aim: false,
        crouch: false,
        inspect: false,
        shoot: false,
        reload: false,
      }
      const out = []
      for (const [scale, name] of [
        [1, 'trial'],
        [1.2, 'trial'],
        [1.2, 'opening'],
        [1.2, 'smoke'],
        [4 / 3, 'trial'],
        [2, 'opening'],
        [1.2, 'shrike'],
      ]) {
        stage.resize(scale)
        game.menu.show(null)
        director.reset()
        game.time = 0
        const playing = name === 'trial' || name === 'shrike'
        if (playing) {
          game.start(false)
          game.equip = 1
          if (name === 'shrike') game.advance(0.39, { ...idle, select: 'shrike' })
          drill.wave = 2
          drill.deploy(true)
        }
        const durations = []
        const batch = 10,
          count = 12
        const renderFrame = i => {
          if (!playing) {
            const offset =
              name === 'smoke' ? opening.blast - opening.iris + i / 60 : (i * introSeconds) / (count * batch)
            stage.draw(director.frame(offset))
          } else {
            const t = i * 0.093
            game.play(1 / 60, {
              ...idle,
              dx: Math.sin(t) * 41,
              dy: Math.sin(t * 2.35) * 8,
              aim: i % 70 < 34,
              side: i < 60 ? 1 : -1,
              shoot: i % 5 === 1,
            })
          }
        }
        for (let i = 0; i < 5; i++) renderFrame(i)
        flush()
        for (let k = 0; k < count; k++) {
          await wait()
          const start = performance.now()
          for (let j = 0; j < batch; j++) renderFrame(k * batch + j)
          flush()
          durations.push((performance.now() - start) / batch)
        }
        durations.sort((a, b) => a - b)
        const mean = durations.reduce((a, b) => a + b) / count
        out.push({
          name,
          width: gl.drawingBufferWidth,
          height: gl.drawingBufferHeight,
          meanMs: +mean.toFixed(2),
          medianMs: +durations[6].toFixed(2),
          slowestBatchMs: +durations.at(-1).toFixed(2),
          throughput: Math.round(1000 / mean),
          drawCalls: stage.renderer.info.render.calls,
          triangles: stage.renderer.info.render.triangles,
          error: gl.getError(),
        })
      }
      return {
        gpu: debug ? gl.getParameter(debug.UNMASKED_RENDERER_WEBGL) : 'Unknown GPU',
        samples: stage.post.main.samples,
        out,
      }
    }),
  { mode: 'capture' },
)
console.log('MSAA samples', result.samples)
console.table(result.out)
await writeFile('.work/renderer.json', JSON.stringify(result, null, 2))
if (result.out.some(row => row.error)) throw Error('WebGL errors rendering benchmark')
