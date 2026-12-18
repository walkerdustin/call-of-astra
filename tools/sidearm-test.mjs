/** Play the sidearm with real Chrome input in an isolated profile. No
 * writes to weapon or simulation state. Also exercise the live replay path. */
import assert from 'node:assert/strict'
import { inChrome, after, snapshot } from './chrome.mjs'
import { turnSpeed } from '../src/input.ts'

const pictures = process.argv.includes('--pictures')
await inChrome(async page => {
  const { mouse, keyboard } = page
  const get = func => page.evaluate(func)
  const wait = (func, timeout = 4200) => page.waitForFunction(func, undefined, { timeout })
  const press = key => keyboard.press(key)
  const select = async (key, pistol) => {
    if (key === 'wheel') await mouse.wheel(0, -120)
    else await press(key)
    await page.waitForFunction(
      wanted => game.player.pistol === wanted && !game.player.loadout.switching,
      pistol,
      { timeout: 1500 },
    )
    assert.equal(await get(() => game.pistol.mount.visible), pistol)
    assert.equal(await get(() => game.weapon.mount.visible), !pistol)
  }
  const shot = async () => {
    await mouse.down()
    await mouse.up()
  }
  const picture = async name => {
    if (pictures) await snapshot(page, 'shrike-' + name)
  }
  const aim = async () => {
    await mouse.down({ button: 'right' })
    await wait(() => game.player.aim === 1)
  }
  const release = () => mouse.up({ button: 'right' })
  const locked = () => wait(() => document.pointerLockElement && game.keyboard.locked && !game.menu.view)
  await press('k')
  await after(page, 344)
  const controls = await page.locator('#bindings').innerText()
  assert.match(controls, /pistol/i)
  assert.match(controls, /wheel/i)
  await picture('controls')
  await press('Escape')
  const box = await page.locator('#quick').boundingBox()
  let x = Math.round(box.x + box.width / 2),
    y = Math.round(box.y + box.height / 2)
  await mouse.click(x, y)
  await locked()
  await select('2', true)
  const start = await get(() => [game.player.ammo, game.drill.armed, game.sound.context.state])
  assert.deepEqual(start, [12, false, 'running'])
  await picture('hip')
  await get(() => {
    const log = (window.pistolLog = {
      frames: [],
      recoil: 0,
      delivery: 0,
      miss: 0,
      aimingOnMove: 0,
      launch: 0,
      glError: 0,
      sounds: [],
    })
    let last = 0
    const front = game.pistol.root.position.clone()
    const sample = now => {
      if (!game.player.pistol || game.menu.view) last = 0
      else {
        const { player: p, pistol, stage } = game
        if (last) log.frames.push(now - last)
        last = now
        if (p.aim === 1 && !p.reload && !p.inspect && p.shotAge > 0.21 && !p.loadout.switching) {
          front.copy(pistol.fiber).applyMatrix4(pistol.parts.slide.matrixWorld).project(stage.nearCamera)
          log.miss = Math.max(log.miss, Math.hypot(front.x * innerWidth * 0.5, front.y * innerHeight * 0.5))
          if (p.walking > 0.3 && Math.abs(p.strafe) > 0.7) log.aimingOnMove++
        }
        if (p.shotAge < 0.12) {
          log.recoil = Math.max(log.recoil, pistol.parts.slide.position.z)
          log.launch = Math.max(log.launch, p.pitchImpulse.value)
        }
        log.delivery = Math.max(log.delivery, game.fx.casings.pool.filter(c => c.mesh.visible).length)
        for (const voice of game.sound.active) {
          for (const [name, buffer] of game.sound.buffers) {
            if (voice.source.buffer === buffer && !log.sounds.includes(name)) log.sounds.push(name)
          }
        }
      }
      requestAnimationFrame(sample)
    }
    requestAnimationFrame(sample)
  })
  await aim()
  await picture('ads')
  await mouse.down()
  await wait(() => game.drill.stats.cores === 1)
  // Keep the trigger down while strafing through the sights. Both the
  // recoil spring and the hand animation need to settle on the same line.
  await keyboard.down('d')
  await wait(() => window.pistolLog.aimingOnMove >= 8)
  await keyboard.up('d')
  await keyboard.down('a')
  await wait(() => game.player.strafe < -0.8)
  await keyboard.up('a')
  assert.deepEqual(await get(() => [game.drill.stats.shots, game.player.ammo]), [1, 11])
  await mouse.up()
  await release()
  await press('v')
  await wait(() => game.player.inspect > 0.471)
  assert.equal(await get(() => game.pistol.parts.index.morphTargetInfluences[1]), 1)
  await picture('inspect')
  await wait(() => game.player.inspect > 1.086)
  assert.ok(await get(() => game.pistol.parts.chamber.visible && game.pistol.parts.slide.position.z > 0.022))
  await shot()
  await wait(() => game.drill.stats.shots === 2 && !game.player.inspect)
  await press('r')
  await wait(() => game.player.reload > 0.31)
  await select('1', false)
  assert.equal(await get(() => game.player.ammo), 32)
  await mouse.down()
  await wait(() => game.player.ammo <= 29)
  await mouse.up()
  const rifle = await get(() => game.player.ammo)
  await select('wheel', true)
  assert.equal(await get(() => game.player.ammo), 10)
  await press('r')
  await wait(() => game.player.reload > 0.59)
  await picture('reload')
  await wait(() => !game.player.reload && game.player.ammo === 12)
  await keyboard.down('ControlLeft')
  await keyboard.down('w')
  await wait(() => game.player.crouch > 0.94)
  await select('q', false)
  assert.equal(await get(() => game.player.ammo), rifle)
  await keyboard.up('w')
  await keyboard.up('ControlLeft')
  await select('q', true)
  await keyboard.down('Shift')
  await keyboard.down('w')
  await wait(() => game.player.sprint > 0.95)
  await select('1', false)
  await select('2', true)
  assert.ok(await get(() => game.pistol.parts.fingers.morphTargetInfluences[0] === 1))
  await picture('sprint')
  await shot()
  await wait(() => game.player.ammo === 11)
  await keyboard.up('Shift')
  await keyboard.up('w')
  console.log(
    'Loadout, aim, one shot on hold, shot from inspection, partial reload, swap-cancel, Ctrl+W and sprint passed',
  )

  for (let i = 10; i >= 0; i--) {
    await wait(() => game.player.cooldown < 0.064)
    if (i === 0) await mouse.down()
    else await shot()
    await page.waitForFunction(i => game.player.ammo === i, i, { timeout: 1500 })
  }
  await wait(() => game.player.emptyReload && game.player.reload > 0.29)
  assert.equal(await get(() => game.pistol.parts.slide.position.z), 0.054)
  await picture('open')
  await press('p')
  await wait(() => game.menu.view === 'pause')
  const r = await get(() => game.player.reload)
  await mouse.up()
  await after(page, 217)
  assert.equal(await get(() => game.player.reload), r)
  await press('Enter')
  await locked()
  await wait(() => game.player.reload > 1.043)
  assert.equal(await get(() => game.pistol.parts.slide.position.z), 0)
  await wait(() => game.player.reload === 0)
  assert.equal(await get(() => game.player.ammo), 12)
  const log = await get(() => {
    const { frames, ...report } = window.pistolLog
    report.glError = game.stage.renderer.getContext().getError()
    return {
      ...report,
      frames: frames.length,
      meanFPS: Math.round((1000 * frames.length) / frames.reduce((a, b) => a + b, 0)),
    }
  })
  console.log('Shrike measurements', log)
  assert.ok(log.recoil > 0.051 && log.launch > 0.009 && log.delivery >= 3)
  assert.ok(log.aimingOnMove >= 8 && log.miss < 0.01, 'Sight wandered ' + log.miss + ' pixels')
  assert.equal(log.glError, 0)
  for (const name of ['seat', 'latch', 'grab', 'draw', 'release', 'close', 'lock', 'check'])
    assert.ok(log.sounds.includes(name), 'Missing ' + name)
  assert.ok(log.sounds.some(s => s.startsWith('brass')))
  await press('p')
  await page.locator('#restart').click()
  await locked()
  assert.deepEqual(await get(() => [game.player.pistol, game.player.ammo, game.drill.stats.shots]), [
    false,
    32,
    0,
  ])
  await select('2', true)
  await aim()
  // Track each incoming target by angular error and send mouse deltas.
  for (let n = 0; n < 28; n++) {
    await wait(() => game.drill.done || game.drill.targets.some(a => a.visible && a.status === 'live'))
    if (await get(() => game.drill.done)) break
    await wait(() => !game.player.reload && game.player.aim === 1 && game.player.cooldown <= 0)
    for (let i = 0; i < 3; i++) {
      const target = await get(() => {
        const p = game.player,
          a = game.drill.targets.find(a => a.visible && a.status === 'live')
        const d = a.position.clone().sub(game.stage.camera.position)
        return [p.yaw + Math.atan2(d.x, -d.z), p.pitch - Math.atan2(d.y, Math.hypot(d.x, d.z))]
      })
      x += Math.round(target[0] / turnSpeed(1))
      y += Math.round(target[1] / turnSpeed(1))
      await mouse.move(x, y)
      await after(page, i === 0 ? 37 : 16)
    }
    await shot()
    await after(page, 148)
  }
  await release()
  await page.locator('#report').waitFor({ state: 'visible', timeout: 3300 })
  const score = await get(() => game.drill.stats)
  assert.equal(score.kills, 12)
  assert.ok(score.cores >= 8)
  console.log('Pistol-only result', score)
  await press('i')
  await wait(() => game.mode === 'intro' && game.cinematic > 0.128)
  assert.deepEqual(await get(() => [game.pistol.mount.visible, game.weapon.mount.visible]), [false, true])
  await press('Space')
  await wait(() => game.menu.view === 'report')
  assert.deepEqual(await get(() => game.drill.stats), score)
  console.log('Returned from intro replay with the pistol score intact')
})
