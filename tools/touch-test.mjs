// A phone playtest. Chrome emulates a dense 844 Ã— 390 touch screen and the
// test sends real multi-touch sequences through DevTools. Like the desktop
// playtest it reads target positions and swipes by the measured angle, but it
// never writes the player, the drones or the score.
import { touchLook, turnSpeed } from '../src/input.ts'
import assert from 'node:assert/strict'
import { inChrome, after, snapshot } from './chrome.mjs'

const keep = process.argv.includes('--pictures')
await inChrome(
  async page => {
    const picture = async name => keep && (await after(page, 120), await snapshot(page, 'touch-' + name))
    const get = func => page.evaluate(func)
    const wait = (func, timeout = 5000) => page.waitForFunction(func, undefined, { timeout })
    const cdp = await page.context().newCDPSession(page)
    const fingers = new Map()
    const send = type =>
      cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: [...fingers].map(([id, p]) => ({ id, x: p.x, y: p.y, radiusX: 6, radiusY: 6 })),
      })
    const press = async (id, x, y) => {
      fingers.set(id, { x, y })
      await send('touchStart')
    }
    const slide = async (id, dx, dy, steps = 6) => {
      const f = fingers.get(id)
      for (let i = 0; i < steps; i++) {
        f.x += dx / steps
        f.y += dy / steps
        await send('touchMove')
        await after(page, 16)
      }
    }
    const lift = async id => {
      fingers.delete(id)
      await send('touchEnd')
    }
    const center = async selector => {
      const box = await page.locator(selector).boundingBox()
      return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
    }
    const tap = async (act, hold = 60) => {
      const { x, y } = await center(`[data-act=${act}]`)
      await press(9, x, y)
      await after(page, hold)
      await lift(9)
    }

    const detected = await get(() => ({
      coarse: matchMedia('(pointer: coarse)').matches,
      points: navigator.maxTouchPoints,
      touch: document.documentElement.classList.contains('touch'),
      pixels: game.stage.size.x * game.stage.size.y,
      options: { ...game.menu.options },
    }))
    console.log('Phone profile', detected)
    assert.ok(detected.coarse && detected.points > 0 && detected.touch)
    assert.equal(detected.options.scale, 100)
    assert.equal(detected.options.reflection, false)
    assert.ok(detected.pixels < 1.1e6, 'Render target stays inside the phone budget')
    await picture('home')
    await page.locator('#settings').tap()
    await picture('options')
    await page.locator('#options .close').tap()
    await page.locator('#keys').tap()
    await picture('controls')
    await page.locator('#controls .close').tap()
    await page.locator('#deploy').tap()
    await wait(() => game.mode === 'intro' && game.cinematic > 1.2)
    assert.ok(await page.locator('[data-act=skip]').isVisible())
    assert.ok(!(await page.locator('[data-act=fire]').isVisible()))
    await picture('intro')
    await tap('skip')
    await wait(() => game.mode === 'play')
    await after(page, 600)
    assert.ok(await page.locator('[data-act=fire]').isVisible())
    await picture('play')

    // Look: a 100 px swipe left turns right by the configured amount.
    const yaw = await get(() => game.player.yaw)
    await press(1, 640, 200)
    await slide(1, -100, 0)
    await lift(1)
    const turned = (await get(() => game.player.yaw)) - yaw
    const expected = 100 * touchLook * turnSpeed(0, 1)
    assert.ok(turned > expected * 0.4 && turned < expected * 1.02, `Turned ${turned}, expected â‰¤ ${expected}`)

    // The floating stick walks, then sprints when pushed past its ring.
    await press(2, 170, 270)
    await slide(2, 0, -50)
    await wait(() => game.player.speed > 2.5 && game.player.sprint < 0.2)
    await slide(2, 0, -90)
    await wait(() => game.player.sprint > 0.9 && document.querySelector('#stick').classList.contains('sprint'))
    await picture('sprint')
    // Fire while still moving: the second finger owns the button.
    const shots = await get(() => game.player.ammo)
    await tap('fire')
    await page.waitForFunction(n => game.player.ammo === n - 1, shots, { timeout: 5000 })
    await lift(2)
    await wait(() => game.player.speed < 0.3)
    console.log('Look, analog walk, sprint and fire on the move passed')

    await tap('aim')
    await wait(() => game.player.aim === 1)
    await picture('ads')
    await tap('aim')
    await wait(() => game.player.aim === 0)
    const sight = await center('[data-act=aim]')
    await press(3, sight.x, sight.y)
    await wait(() => game.player.aim === 1)
    await slide(3, -40, 0)
    await after(page, 300)
    await lift(3)
    await wait(() => game.player.aim === 0)
    await tap('crouch')
    await wait(() => game.player.crouch > 0.95)
    await picture('crouch')
    await tap('crouch')
    await wait(() => game.player.crouch < 0.05)
    await tap('jump')
    await wait(() => game.player.position.y > 0.3)
    await wait(() => game.player.position.y === 0)
    await tap('reload')
    await wait(() => game.player.reload > 0.5)
    await wait(() => game.player.reload === 0 && game.player.ammo === 32)
    await tap('swap')
    await wait(() => game.player.pistol && game.player.loadout.equipped === 1)
    assert.equal(await page.locator('[data-act=swap] span').textContent(), 'Rifle')
    await tap('inspect')
    await wait(() => game.player.inspect > 0.9)
    await picture('pistol')
    console.log('Aim toggle, aim hold, crouch, jump, reload, swap and inspect passed')

    await tap('pause')
    await wait(() => game.menu.view === 'pause')
    assert.ok(!(await page.locator('#touch').isVisible()))
    await picture('pause')
    await page.locator('#resume').tap()
    await wait(() => game.menu.view === null)
    await page.setViewportSize({ width: 390, height: 844 })
    await wait(() => game.menu.view === 'pause')
    assert.ok(await page.locator('#rotate').isVisible())
    await picture('portrait')
    await page.setViewportSize({ width: 844, height: 390 })
    assert.ok(!(await page.locator('#rotate').isVisible()))
    await page.locator('#restart').tap()
    await wait(() => game.menu.view === null && game.mode === 'play' && !game.drill.armed)
    console.log('Pause button, resume, portrait pause and restart passed')

    // Clear the range with swipes and taps alone.
    await tap('aim')
    await wait(() => game.player.aim === 1)
    const fire = await center('[data-act=fire]')
    const aimAt = async () => {
      const t = await get(() => {
        const p = game.player,
          a = game.drill.targets.find(a => a.visible && a.status === 'live')
        if (!a) return null
        const d = a.position.clone().sub(game.stage.camera.position)
        const yaw = -Math.atan2(d.x, -d.z)
        const pitch = Math.atan2(d.y, Math.hypot(d.x, d.z))
        return { dx: p.yaw - yaw, dy: p.pitch - pitch, aim: p.aim }
      })
      if (!t) return false
      const scale = turnSpeed(t.aim, 1) * touchLook
      let dx = t.dx / scale,
        dy = t.dy / scale
      // Long turns take several swipes, as a player would make them.
      while (Math.abs(dx) > 0.5 || Math.abs(dy) > 0.5) {
        const sx = Math.max(-260, Math.min(260, dx)),
          sy = Math.max(-150, Math.min(150, dy))
        await press(4, 520 - sx / 2, 170 - sy / 2)
        await slide(4, sx, sy, 3)
        await lift(4)
        dx -= sx
        dy -= sy
      }
      return true
    }
    for (let n = 0; n < 40; n++) {
      await wait(() => game.drill.done || game.drill.targets.some(a => a.visible && a.status === 'live'))
      if (await get(() => game.drill.done)) break
      for (let i = 0; i < 4; i++) if (!(await aimAt())) break
      await press(5, fire.x, fire.y)
      await after(page, 40)
      await lift(5)
      await after(page, 140)
      if ((await get(() => game.drill.stats.kills)) === 12) break
    }
    await page.locator('#report').waitFor({ state: 'visible', timeout: 4000 })
    const stats = await get(() => game.drill.stats)
    console.log('Touch trial', stats)
    assert.equal(stats.kills, 12)
    assert.ok(!(await page.locator('#touch').isVisible()))
    await picture('report')
    console.log('All 12 drones cleared with touch input')
  },
  { width: 844, height: 390, phone: true, mode: 'qa&touch' },
)
