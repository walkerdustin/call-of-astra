// Native PNG frames saved by the capture passes, before video compression.
import { copyFile, mkdir, writeFile } from 'node:fs/promises'
import { inChrome } from './chrome.mjs'

const frames = [
  ['hook-104', '01 - Vesper'],
  ['live-20', '02 - Flight deck'],
  ['live-100', '03 - Kestrel'],
  ['live-197', '04 - Sight'],
  ['live-208', '05 - Impact'],
  ['hook-192', '07 - Approach'],
  ['hook-36', '08 - Iris'],
  ['hook-273', '09 - Plant'],
  ['hook-305', '10 - Armed'],
  ['hook-373', '11 - Switch'],
  ['hook-414', '12 - Breach'],
  ['hook-492', '13 - Entry'],
  ['pistol-86', '14 - Shrike'],
  ['pistol-113', '15 - Chamber check'],
  ['pistol-211', '16 - Sprint'],
  ['pistol-273', '17 - Iron sights'],
  ['pistol-279', '18 - Brass'],
  ['pistol-439', '19 - Reload'],
  ['pistol-897', '20 - Hip fire'],
  ['pistol-982', '21 - Slide lock'],
]
await mkdir('release/Stills', { recursive: true })
for (const [source, name] of frames) {
  await copyFile('.work/' + source + '.png', 'release/Stills/' + name + '.png')
}

// Reproduce three moments from the Shrike clip at 4K. Accumulate subpixel
// samples at a fixed instant to keep the engraved markings and brass sharp.
if (process.argv.includes('--clean')) {
  await inChrome(
    async page => {
      await page.evaluate(async () => {
        const { Exposure } = await import('/src/exposure.ts')
        const { ShrikeRun } = await import('/tools/shrike-take.mjs')
        const exposure = new Exposure(game, 2)
        const run = new ShrikeRun(game)
        game.start(false)
        let frame = 0
        window.still = target => {
          while (frame <= target) {
            game.advance(1 / 60, run.controls(frame++))
            run.update()
          }
          const canvas = exposure.capture(16, () => game.time)
          const gl = game.stage.renderer.getContext()
          if (gl.getError() || canvas.width !== 3840 || canvas.height !== 2160) throw Error('Invalid 4K frame')
          return canvas.toDataURL('image/png').split(',')[1]
        }
      })
      for (const [frame, name] of [
        [86, '22 - P-12 Shrike'],
        [273, '23 - Sight picture'],
        [279, '24 - Ejection'],
      ]) {
        const png = await page.evaluate(frame => window.still(frame), frame)
        await writeFile('release/Stills/' + name + ' 4K.png', Buffer.from(png, 'base64'))
      }
    },
    { mode: 'capture' },
  )
}
