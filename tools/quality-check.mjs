// Adaptive quality in Chrome. On desktop the GPU timer has to climb from the
// lowest step back to full quality. On the phone profile, where only frame
// intervals count, an artificial load that scales with the pixel count stands
// in for a slow GPU, and a fixed load stands in for a slow CPU.
import assert from 'node:assert/strict'
import { inChrome } from './chrome.mjs'

const helpers = page => ({
  get: func => page.evaluate(func),
  wait: (func, timeout = 5000) => page.waitForFunction(func, undefined, { timeout }),
})

await inChrome(
  async page => {
    const { get, wait } = helpers(page)
    const start = await get(() => ({
      index: game.quality.index,
      top: game.quality.top,
      timer: !!game.gpu?.ext,
    }))
    console.log('Desktop calibration', start)
    assert.equal(start.index, start.top)
    assert.ok(start.timer, 'Chrome exposes GPU timer queries on this machine')
    await page.locator('#quick').click()
    await wait(() => game.mode === 'play' && !!document.pointerLockElement)
    await get(() => {
      game.quality.index = 0
      game.pendingSize = true
    })
    await wait(() => !game.stage.reflection && game.stage.size.x < 1000)
    const begun = Date.now()
    await wait(() => game.quality.index === game.quality.top && game.stage.reflection, 45000)
    console.log('GPU timer climbed from 50% to 120% with reflections in', Date.now() - begun, 'ms')
    await page.keyboard.press('p')
    await wait(() => game.menu.view === 'pause')
    await page.locator('#settings').click()
    const output = page.locator('#set-scale + output')
    assert.equal(await output.textContent(), 'Auto 120%')
    assert.ok(await page.locator('#set-adaptive').isChecked())
    assert.ok(await page.locator('#set-reflection').isChecked())
    // Moving a graphics control hands it to the player.
    await page.focus('#set-scale')
    await page.keyboard.press('ArrowLeft')
    await wait(() => !game.menu.options.adaptive && !game.pendingSize)
    assert.equal(await output.textContent(), '115%')
    assert.ok(!(await page.locator('#set-adaptive').isChecked()))
    assert.ok(await get(() => Math.abs(game.stage.size.y - 1080 * 1.15) < 2))
    await page.locator('#set-adaptive').click()
    await wait(() => game.menu.options.adaptive && !game.pendingSize)
    assert.equal(await output.textContent(), 'Auto 120%')
    console.log('Settings show the live step, a manual change takes over, and the toggle returns it')
  },
  { width: 1920, height: 1080 },
)

await inChrome(
  async page => {
    const { get, wait } = helpers(page)
    await get(() => {
      const draw = game.stage.draw.bind(game.stage)
      const top = game.stage.size.x * game.stage.size.y
      window.load = { perPixel: 0, fixed: 0 }
      game.stage.draw = time => {
        draw(time)
        const { size } = game.stage
        const ms = (window.load.perPixel * size.x * size.y) / top + window.load.fixed
        const end = performance.now() + ms
        while (performance.now() < end);
      }
    })
    assert.equal(await get(() => game.gpu), null, 'Phones rely on frame intervals alone')
    await page.locator('#quick').tap()
    await wait(() => game.mode === 'play')
    // A GPU that needs 28 ms at full quality.
    await get(() => (window.load.perPixel = 28))
    await wait(() => game.quality.index <= 3, 15000)
    await page.waitForTimeout(6000)
    const settled = await get(() => ({ index: game.quality.index, reflection: game.stage.reflection }))
    console.log('Slow phone GPU settled on step', settled)
    assert.ok(settled.index >= 1 && settled.index <= 3 && !settled.reflection)
    await get(() => (window.load.perPixel = 0))
    await wait(() => game.quality.index === game.quality.top, 30000)
    console.log('The phone climbed back to 100% with reflections when the load eased')
    // A fixed 30 ms load doesn't depend on resolution. After two steps with no
    // gain the controller restores the picture and holds.
    await get(() => (window.load.fixed = 30))
    await wait(() => game.quality.index < game.quality.top, 8000)
    await wait(() => game.quality.index === game.quality.top, 15000)
    await page.waitForTimeout(8000)
    assert.equal(await get(() => game.quality.index), await get(() => game.quality.top))
    console.log('A CPU-limited phone keeps full quality rather than blurring for nothing')
  },
  { width: 844, height: 390, phone: true, mode: 'qa&touch' },
)
