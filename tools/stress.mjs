/** Regression coverage for unusual timings, changes in display size and long
 * sessions. Use a disposable Chrome profile with no desktop audio or input. */
import { introSeconds, opening } from '../src/shared.ts'
import assert from 'node:assert/strict'
import { inChrome, after, snapshot } from './chrome.mjs'

const keep = process.argv.includes('--pictures')
await inChrome(
  async page => {
    const get = fn => page.evaluate(fn)
    const wait = (fn, timeout = 5000) => page.waitForFunction(fn, undefined, { timeout })
    const mouse = page.mouse,
      key = page.keyboard
    const press = code => key.press(code)
    const click = id => page.locator('#' + id).click()
    const locking = () => wait(() => !!document.pointerLockElement)
    const pause = async () => {
      await press('p')
      await wait(
        () =>
          game.menu.view === 'pause' &&
          !document.pointerLockElement &&
          game.sound.context.state === 'suspended',
      )
    }
    await click('settings')
    await page.focus('#set-field')
    await press('End')
    await page.focus('#set-scale')
    await press('Home')
    await click('set-reflection')
    await after(page, 210)
    assert.deepEqual(
      await get(() => [game.menu.options.field, game.menu.options.scale, game.stage.reflection]),
      [85, 60, false],
    )
    for (const [width, height] of [
      [1280, 720],
      [1280, 1024],
      [1920, 1200],
      [2560, 1440],
      [3440, 1440],
      [3840, 2160],
      [1440, 810],
    ]) {
      await page.setViewportSize({ width, height })
      await wait(
        () => !game.pendingSize && Math.abs(game.stage.camera.aspect - innerWidth / innerHeight) < 0.001,
      )
      const result = await get(() => {
        const ui = document.querySelector('#overlay')
        const outside = [...ui.querySelectorAll('button,input,output,h2,label')]
          .filter(el => {
            const { x, y, width, height } = el.getBoundingClientRect()
            return width && height && (x < 0 || y < 0 || x + width > innerWidth || y + height > innerHeight)
          })
          .map(el => el.id || el.textContent)
        const gl = game.stage.renderer.getContext()
        return { outside, gl: gl.getError(), width: gl.drawingBufferWidth, height: gl.drawingBufferHeight }
      })
      assert.deepEqual(result.outside, [], width + 'px interface exceeds window bounds')
      assert.equal(result.gl, 0)
      assert.ok(Math.abs(width / height - result.width / result.height) < 0.006)
      if (keep && [1280, 3440].includes(width)) await snapshot(page, 'settings-' + width + 'x' + height)
    }
    console.log('Settings fit seven desktop sizes including 5:4, 21:9 and 4K')
    await press('Escape')
    await click('deploy')
    await locking()
    await wait(() => game.cinematic > 0.39)
    await pause()
    const t = await get(() => game.cinematic)
    await after(page, 212)
    assert.equal(await get(() => game.cinematic), t)
    await press('Enter')
    await locking()
    await page.waitForFunction(t => game.cinematic > t, opening.blast - opening.iris + 0.131, {
      timeout: (opening.blast + 2) * 1000,
    })
    await pause()
    const blast = () =>
      get(() => [
        game.cinematic,
        game.stage.post.look.plumeAge.value,
        game.stage.leaves[0].rotation.y,
        game.director.entry.broken,
        game.sound.context.currentTime,
        game.fx.bits.length,
      ])
    const frozen = await blast()
    assert.ok(frozen[1] > 0 && frozen[1] < 0.9 && frozen[3] && frozen[5] > 0)
    await after(page, 165)
    assert.deepEqual(await blast(), frozen)
    await press('Enter')
    await locking()
    await page.waitForFunction(t => game.cinematic > t, introSeconds - 0.51, {
      timeout: (introSeconds + 2) * 1000,
    })
    await get(() => {
      window.endFrame = { angle: 0, first: 0 }
      function record() {
        if (game.mode === 'intro') {
          endFrame.angle = game.stage.camera.fov
          requestAnimationFrame(record)
        } else endFrame.first = game.stage.camera.fov
      }
      requestAnimationFrame(record)
    })
    await key.down('w')
    await mouse.down()
    await wait(() => game.mode === 'play' && game.player.position.z < 9.871)
    await key.up('w')
    await mouse.up()
    assert.equal(await get(() => game.drill.stats.shots), 0)
    const lens = await get(() => window.endFrame)
    assert.equal(lens.first, 85)
    assert.ok(Math.abs(lens.first - lens.angle) < 1, JSON.stringify(lens))
    console.log('Paused intro stayed frozen, held forward carried through, no buffered shot', lens)
    await pause()
    await page.locator('#pause .home-button').click()
    // Both earlier defaults move to 1.0, as does a saved 0.30. A custom
    // speed stays proportional, and none of these migrations touch video.
    for (const [version, sensitivity, expected] of [
      [undefined, 1, 1],
      [2, 0.8, 1],
      [2, 0.3, 1],
      [2, 0.45, 1.5],
    ]) {
      await page.evaluate(
        ([version, sensitivity]) => {
          const storage = 'astra.cold-start.preferences'
          const old = JSON.parse(localStorage.getItem(storage))
          localStorage.setItem(storage, JSON.stringify({ ...old, version, sensitivity }))
        },
        [version, sensitivity],
      )
      await page.reload({ waitUntil: 'domcontentloaded' })
      await wait(() => document.body.classList.contains('loaded'), 15000)
      assert.deepEqual(
        await get(() => [game.menu.options.field, game.menu.options.scale, game.stage.reflection]),
        [85, 60, false],
      )
      assert.equal(await get(() => game.menu.options.sensitivity), expected)
      assert.equal(await page.locator('#set-sensitivity + output').textContent(), expected.toFixed(1) + '×')
    }
    console.log('Saved 0.30 and legacy defaults migrated to 1.0, custom settings preserved')
    await click('settings')
    await click('defaults')
    await press('Escape')
    await wait(() => game.stage.reflection && !game.pendingSize)
    assert.deepEqual(await get(() => [game.menu.options.field, game.menu.options.scale]), [63, 120])
    const quick = await page.locator('#quick').boundingBox()
    await click('quick')
    await locking()
    await after(page, 319)
    const programs = await get(() => game.stage.renderer.info.programs.length)
    // Look at the deck, then keep the trigger held through two full cell cycles.
    await mouse.move(quick.x + quick.width / 2, quick.y + quick.height / 2 + 1050)
    await wait(() => game.player.pitch < -0.45)
    await mouse.down()
    await wait(() => game.drill.stats.shots >= 80, 14500)
    await mouse.up()
    await after(page, 1212)
    const burst = await get(() => ({
      shots: game.drill.stats.shots,
      ammo: game.player.ammo,
      marks: game.fx.marks.count,
      particles: game.fx.bits.length,
      voices: game.sound.active.size,
      programs: game.stage.renderer.info.programs.length,
      gl: game.stage.renderer.getContext().getError(),
    }))
    console.log('Continuous fire', burst)
    assert.equal(burst.shots + burst.ammo, 96)
    assert.equal(burst.marks, 76)
    assert.equal(burst.particles, 0)
    assert.ok(burst.voices < 13)
    assert.equal(burst.programs, programs)
    assert.equal(burst.gl, 0)
    await pause()
    await click('restart')
    await locking()
    await after(page, 375)
    const fresh = await get(() => [
      game.drill.stats.shots,
      game.player.ammo,
      game.fx.marks.count,
      game.drill.armed,
    ])
    assert.deepEqual(fresh, [0, 32, 0, false])
    console.log('Restart cleared particles, decals, scores and inputs')
    await pause()
    // Emulate a browser that blocks pointer lock until a second gesture.
    const blockCapture = () =>
      get(() => {
        game.stage.renderer.domElement.requestPointerLock = () =>
          Promise.reject(new DOMException('Gesture blocked in test', 'NotAllowedError'))
      })
    const allowCapture = () => get(() => delete game.stage.renderer.domElement.requestPointerLock)
    await blockCapture()
    await click('restart')
    await wait(() => game.pointer === 'retry')
    await allowCapture()
    await mouse.click(720, 405)
    await locking()
    await after(page, 165)
    assert.deepEqual(await get(() => [game.drill.armed, game.drill.stats.shots]), [false, 0])
    await pause()
    await blockCapture()
    await click('restart')
    await wait(() => game.pointer === 'retry')
    await mouse.click(720, 405)
    await wait(() => game.pointer === 'cursor')
    assert.equal(await get(() => game.drill.stats.shots), 0)
    await mouse.click(720, 405)
    await wait(() => game.drill.stats.shots === 1)
    await allowCapture()
    await pause()
    await press('Enter')
    await locking()
    console.log('Capture retry did not fire, cursor fallback and recovery passed')
    await wait(() => game.keyboard.locked)
    await pause()
    // Keep the game playable on a refused grant. A subsequent Ctrl gesture
    // should restore protected movement and dismiss the windowed warning.
    await get(() => {
      navigator.keyboard.lock = () => Promise.reject(new DOMException('Denied in test', 'NotAllowedError'))
    })
    await press('Enter')
    await locking()
    await wait(() => !game.keyboard.locked && !document.querySelector('#notice').hidden)
    assert.match(await page.locator('#notice').textContent(), /Use C or X/)
    await key.down('c')
    await wait(() => game.player.crouch > 0.9)
    await key.up('c')
    await wait(() => game.player.crouch < 0.1)
    await get(() => delete navigator.keyboard.lock)
    await key.down('w')
    await key.down('ControlLeft')
    await wait(() => game.keyboard.locked && game.player.crouch > 0.9 && game.player.velocity.z < -1)
    assert.equal(await page.locator('#notice').isVisible(), false)
    await key.up('w')
    await press('p')
    await key.up('ControlLeft')
    await wait(() => game.menu.view === 'pause' && !document.pointerLockElement && !game.keyboard.locked)
    await press('Enter')
    await locking()
    await wait(() => game.keyboard.locked && game.player.crouch < 0.05)
    assert.equal(await get(() => game.input.held.size), 0)
    console.log('Keyboard denial, C fallback, Ctrl recovery, pause while crouching and key release passed')
  },
  { width: 1440, height: 810 },
)
