// An end-to-end pass with real keyboard and mouse events on desktop Chrome.
// The test reads the moving targets' positions, then drives the mouse by the
// measured angular difference. It never writes poses, health, time or score.
import { turnSpeed } from '../src/input.ts'
import { introSeconds } from '../src/shared.ts'
import assert from 'node:assert/strict'
import { writeFile } from 'node:fs/promises'
import { inChrome, after, snapshot } from './chrome.mjs'

const keep = process.argv.includes('--pictures')
const result = await inChrome(async page => {
  const picture = async name => {
    if (!keep) return
    if (['pause', 'controls'].includes(name)) await after(page, 294)
    await snapshot(page, 'test-' + name)
  }
  const get = func => page.evaluate(func)
  const wait = (func, timeout = 5000) => page.waitForFunction(func, undefined, { timeout })
  const press = key => page.keyboard.press(key)
  const mouse = page.mouse,
    key = page.keyboard
  const down = () => mouse.down({ button: 'right' })
  const up = () => mouse.up({ button: 'right' })
  const shoot = async (ms = 29) => {
    await mouse.down()
    await after(page, ms)
    await mouse.up()
  }
  let x = 960,
    y = 825
  const point = async (dx, dy) => {
    x += Math.round(dx)
    y += Math.round(dy)
    await mouse.move(x, y)
  }
  const lock = async () =>
    wait(() => document.pointerLockElement === document.querySelector('#view') && game.keyboard.locked)
  const startControls = async () => {
    await page.locator('#settings').click()
    await page.focus('#set-sensitivity')
    assert.equal(await get(() => game.menu.options.sensitivity), 1)
    await press('ArrowRight')
    assert.equal(await get(() => game.menu.options.sensitivity), 1.01)
    await page.locator('#defaults').click()
    assert.equal(await get(() => game.menu.options.sensitivity), 1)
    await press('Escape')
    await press('k')
    await page.locator('#controls').waitFor({ state: 'visible' })
    await picture('controls')
    await press('Escape')
    await page.locator('#home').waitFor({ state: 'visible' })
  }
  await startControls()
  await mouse.move(x, y)
  await press('Enter')
  await lock()
  await wait(() => game.cinematic > 0)
  await get(() => {
    const analysis = game.sound.context.createAnalyser()
    analysis.fftSize = 2048
    game.sound.master.connect(analysis)
    const samples = new Float32Array(analysis.fftSize)
    const log = (window.sampleLog = {
      levels: {},
      frames: {},
      introStart: performance.now() - game.cinematic * 1000,
    })
    let last = 0,
      mode = ''
    function monitor(now) {
      let category = game.menu.view ?? game.mode
      if (category === 'play') {
        if (!log.introMs) log.introMs = now - log.introStart
        category = game.drill.armed ? 'engaged' : 'standby'
      }
      analysis.getFloatTimeDomainData(samples)
      let power = 0
      for (let j = 0; j < samples.length; j += 4) power += samples[j] ** 2
      log.levels[category] = Math.max(Math.sqrt((power * 4) / samples.length), log.levels[category] || 0)
      if (mode === category && now > last) {
        const arr = (log.frames[mode] ??= [])
        if (arr.length < 6000) arr.push(now - last)
      }
      last = now
      mode = category
      requestAnimationFrame(monitor)
    }
    requestAnimationFrame(monitor)
  })
  await wait(() => game.mode === 'play', introSeconds * 1000 + 3500)
  await lock()
  await after(page, 420)
  const first = await get(() => ({
    duration: game.cinematic,
    zero: game.drill.stats.seconds,
    audio: game.sound.context.state,
    clips: game.sound.buffers.size,
    shots: game.drill.stats.shots,
    ammo: game.player.ammo,
  }))
  assert.deepEqual(first, { duration: introSeconds, zero: 0, audio: 'running', clips: 45, shots: 0, ammo: 32 })
  await picture('start')
  await down()
  await wait(() => game.player.aim > 0.36 && game.player.aim < 1)
  await wait(() => game.player.aim === 1)
  assert.equal(await get(() => game.drill.armed), false)
  await picture('ads')
  await shoot()
  await wait(() => game.drill.stats.kills === 1)
  assert.equal(await get(() => game.drill.stats.cores), 1)
  console.log('Intro, mouse capture, ADS and first core hit passed')
  await picture('impact')
  await press('p')
  await wait(() => game.menu.view === 'pause' && !document.pointerLockElement)
  await up()
  await wait(() => game.sound.context.state === 'suspended')
  const paused = await get(() => game.time)
  await after(page, 219)
  assert.equal(await get(() => game.time), paused)
  await press('Enter')
  await lock()
  await wait(() => game.player.aim === 0)
  await press('m')
  await wait(() => game.sound.master.gain.value < 0.002)
  await press('m')
  await wait(() => game.sound.master.gain.value > 0.7)
  await press('h')
  await wait(() => document.querySelector('#hud').hidden)
  await press('h')
  await wait(() => !document.querySelector('#hud').hidden)
  await press('r')
  await wait(() => game.player.reload > 0.668)
  await picture('reload')
  await wait(() => game.player.reload === 0)
  assert.equal(await get(() => game.player.ammo), 32)
  await press('v')
  await wait(() => game.player.inspect > 0.871)
  await picture('inspect')
  await down()
  await wait(() => game.player.aim === 1 && game.player.inspect === 0)
  await up()
  await key.down('w')
  await wait(() => game.player.position.z < 9.5)
  await key.down('Shift')
  await wait(() => game.player.sprint > 0.9)
  await key.up('Shift')
  await key.up('w')
  await press('Space')
  await wait(() => game.player.position.y > 0.36)
  await wait(() => game.player.position.y === 0)
  await key.down('ControlLeft')
  await wait(() => game.player.crouch > 0.92)
  await key.down('s')
  await key.down('a')
  await wait(() => game.player.velocity.z > 1 && game.player.velocity.x < -1 && game.player.crouch > 0.95)
  await key.up('a')
  await key.up('s')
  await key.up('ControlLeft')
  await wait(() => game.player.crouch < 0.1)
  await key.down('ControlRight')
  await key.down('w')
  await key.down('d')
  await wait(() => game.player.velocity.z < -1 && game.player.velocity.x > 1 && game.player.crouch > 0.95)
  await key.up('d')
  await key.up('w')
  await key.up('ControlRight')
  await wait(() => game.player.crouch < 0.1)
  await press('x')
  await key.down('w')
  await key.down('d')
  await wait(() => game.player.velocity.z < -1 && game.player.velocity.x > 1 && game.player.crouch > 0.95)
  await picture('crouch')
  await key.up('d')
  await key.up('w')
  await press('x')
  await wait(() => game.player.crouch < 0.1)
  await lock()
  await press('p')
  await wait(() => game.menu.view === 'pause')
  await picture('pause')
  console.log('Pause, resume, mute, HUD, reload, inspect, movement, sprint, jump and crouch passed')
  // Restart from a known cursor position to keep the simulated input inside the viewport.
  const rect = await page.locator('#restart').boundingBox()
  x = Math.round(rect.x + rect.width / 2)
  y = Math.round(rect.y + rect.height / 2)
  await mouse.click(x, y)
  await lock()
  await wait(() => game.menu.view === null && game.mode === 'play' && !game.drill.armed)
  await down()
  await wait(() => game.player.aim === 1)
  const tracking = async () => {
    const target = await get(() => {
      const p = game.player,
        a = game.drill.targets.find(a => a.visible && a.status === 'live')
      if (!a) return null
      const diff = a.position.clone().sub(game.stage.camera.position)
      const yaw = -Math.atan2(diff.x, -diff.z)
      const pitch = Math.atan2(diff.y, Math.hypot(diff.x, diff.z))
      return { dx: p.yaw - yaw, dy: p.pitch - pitch, aim: p.aim, sensitivity: game.menu.options.sensitivity }
    })
    if (!target) return null
    const speed = turnSpeed(target.aim, target.sensitivity)
    return { dx: target.dx / speed, dy: target.dy / speed }
  }
  const log = []
  for (let n = 0; n < 28; n++) {
    await wait(() => game.drill.done || game.drill.targets.some(a => a.visible && a.status === 'live'))
    if (await get(() => game.drill.done)) break
    for (let i = 0; i < 3; i++) {
      const target = await tracking()
      if (!target) break
      await point(target.dx, target.dy)
      await after(page, i === 0 ? 57 : 22)
    }
    await shoot()
    await after(page, 149)
    const s = await get(() => ({ ...game.drill.stats, wave: game.drill.wave + 1 }))
    log.push(s)
    if (s.kills !== log.at(-2)?.kills)
      console.log('Wave', s.wave, 'kills', s.kills, 'shots', s.shots, 'cores', s.cores)
    if (s.kills === 12) break
  }
  await up()
  await page.locator('#report').waitFor({ state: 'visible', timeout: 3600 })
  const stats = await get(() => game.drill.stats)
  assert.equal(stats.kills, 12)
  assert.ok(stats.hits <= stats.shots && stats.shots >= 12 && stats.score > 1200)
  assert.ok(
    await get(
      () =>
        !document.pointerLockElement &&
        Number(document.querySelector('#score').textContent.replaceAll(',', '')) === game.drill.stats.score,
    ),
  )
  await after(page, 370)
  await picture('report')
  const data = await get(() => {
    const out = {}
    for (const [name, frames] of Object.entries(window.sampleLog.frames)) {
      if (!frames.length) continue
      const sorted = frames.toSorted((a, b) => a - b)
      const pct = q => Number(sorted[Math.floor(q * sorted.length)].toFixed(2))
      const mean = frames.reduce((a, b) => a + b) / frames.length
      out[name] = {
        frames: frames.length,
        p50: pct(0.5),
        p95: pct(0.95),
        p99: pct(0.99),
        meanFPS: Math.round(1000 / mean),
      }
    }
    return {
      introMs: window.sampleLog.introMs,
      levels: window.sampleLog.levels,
      timings: out,
      glError: game.stage.renderer.getContext().getError(),
    }
  })
  assert.ok(
    data.introMs >= introSeconds * 1000 - 150 && data.introMs < introSeconds * 1000 + 275,
    `Opening took ${data.introMs}ms`,
  )
  assert.ok(data.levels.intro > 0.04 && data.levels.engaged > 0.04)
  assert.equal(data.glError, 0)
  const report = await page.locator('#report').innerText()
  await page.locator('#report .watch').click()
  await wait(() => game.mode === 'intro' && game.cinematic > 0.15)
  assert.equal(await get(() => !game.keyboard.locked && !document.pointerLockElement), true)
  await press('p')
  await wait(() => game.menu.view === 'pause')
  await page.locator('#stop-replay').click()
  await wait(() => game.menu.view === 'report')
  assert.deepEqual(await get(() => game.drill.stats), stats)
  assert.equal(await page.locator('#report').innerText(), report)
  await press('i')
  await wait(() => game.cinematic > 0.35)
  await wait(() => game.menu.view === 'report', (introSeconds + 1) * 1000)
  assert.deepEqual(await get(() => game.drill.stats), stats)
  assert.equal(await page.locator('#report').innerText(), report)
  console.log('Replay from results preserved the full report on interruption and natural completion')
  await press('Enter')
  await lock()
  await wait(() => game.mode === 'play' && game.drill.stats.kills === 0 && !game.drill.armed)
  await page.evaluate(() => document.exitPointerLock())
  await wait(() => game.menu.view === 'pause')
  await page.locator('#pause .home-button').click()
  await page.locator('#home').waitFor({ state: 'visible' })
  assert.equal(await get(() => document.querySelector('#personal').hidden), false)
  await page.locator('#deploy').click()
  await wait(() => game.cinematic > 0.53)
  await key.down('c')
  await key.down('s')
  await press('Space')
  await wait(() => game.mode === 'play')
  await wait(() => game.player.velocity.z > 1 && game.player.crouch > 0.95)
  await wait(() => game.player.position.z > 16.65 && game.sound.wind.gain.gain.value > 0.145)
  await wait(() => {
    const sounds = game.sound
    return Array.from(sounds.active).some(voice =>
      [0, 1, 2, 3, 4].some(i => voice.source.buffer === sounds.buffers.get('ice' + i)),
    )
  })
  await key.up('s')
  await key.up('c')
  await key.down('w')
  await wait(() => game.player.position.z < 11.6 && game.sound.wind.gain.gain.value < 0.05)
  await key.up('w')
  await lock()
  assert.equal(await get(() => game.drill.stats.shots), 0)
  console.log('All waves, score, replay, lost pointer, personal best, skip and bridge audio passed')
  return { stats, ...data }
})
await writeFile('.work/playtest.json', JSON.stringify(result, null, 2))
console.log(result)

// Exit before the queued DOM event has necessarily run. Keep each burst
// below the browser's rate limit on repeated pointer lock requests.
await inChrome(
  async page => {
    await page.locator('#quick').click()
    for (let i = 0; i < 8; i++) {
      await page.waitForFunction(() => !!document.pointerLockElement, undefined, { timeout: 3000 })
      await page.evaluate(() => document.exitPointerLock())
      await page.waitForFunction(
        () => game.menu.view === 'pause' && game.sound.context.state === 'suspended',
        undefined,
        { timeout: 3000 },
      )
      if (i < 7) await page.keyboard.press('Enter')
    }
    // Give any late Web Audio acknowledgments time to arrive.
    await after(page, 240)
    assert.deepEqual(await page.evaluate(() => [game.menu.view, game.sound.context.state]), [
      'pause',
      'suspended',
    ])
    await page.keyboard.press('Enter')
    await page.waitForFunction(
      () => !!document.pointerLockElement && game.sound.context.state === 'running',
      undefined,
      { timeout: 3000 },
    )
    console.log('Eight immediate mouse-release cycles and the final audio resume passed')
  },
  { width: 1280, height: 720 },
)
