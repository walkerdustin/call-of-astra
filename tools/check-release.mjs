// Black-box tests of the shipped versions. No developer-mode window hooks.
import { introSeconds } from '../src/shared.ts'
import assert from 'node:assert/strict'
import { readFile, readdir } from 'node:fs/promises'
import { relative, join, sep } from 'node:path'
import { unzipSync } from 'three/examples/jsm/libs/fflate.module.js'
import { inChrome, after, snapshot } from './chrome.mjs'

const keep = process.argv.includes('--pictures')
async function checkArchive() {
  const zip = unzipSync(await readFile('release/Cold Start - Web.zip'))
  const entries = await readdir('dist', { recursive: true, withFileTypes: true })
  const paths = entries
    .filter(e => e.isFile())
    .map(e => relative('dist', join(e.parentPath, e.name)).split(sep).join('/'))
  assert.ok(zip['index.html'] && zip['THIRD_PARTY.txt'])
  assert.deepEqual(Object.keys(zip).sort(), paths.sort())
  for (const path of paths) {
    assert.ok((await readFile(join('dist', path))).equals(zip[path]), 'Archive mismatch in ' + path)
  }
  console.log('Web archive contains all', paths.length, 'files from the production build')
}

async function check(page) {
  const key = k => page.keyboard.press(k)
  const wait = func => page.waitForFunction(func, undefined, { timeout: (introSeconds + 3) * 1000 })
  const enter = async selector => {
    await page.locator(selector).click()
    await wait(() => !!document.pointerLockElement && !!document.fullscreenElement && window.lockLog.granted)
    await wait(() => !document.querySelector('#hud').hidden)
  }
  const offline = page.url().startsWith('file:')
  const label = offline ? 'portable' : 'web'
  const fps = page.locator('#fps')
  const state = await page.evaluate(() => ({
    injected: 'game' in window,
    width: document.querySelector('#view').width,
    fonts: [...document.fonts].map(f => f.status),
    packaged: Object.keys(window.__astraFiles ?? {}).length,
    network: performance.getEntriesByType('resource').filter(r => r.name.startsWith('http')).length,
  }))
  assert.equal(state.injected, false)
  assert.ok(state.width >= 1280)
  assert.deepEqual(state.fonts, ['loaded', 'loaded', 'loaded'])
  if (offline) {
    assert.equal(state.network, 0)
    assert.equal(state.packaged, 71)
  }
  await after(page, 311)
  if (keep) await snapshot(page, label + '-title')
  // Observe the actual Keyboard Lock grant in Chrome. Synthetic key input
  // alone can reach a page even when reserved browser chords would not.
  await page.evaluate(() => {
    const keyboard = navigator.keyboard
    const lock = keyboard.lock.bind(keyboard),
      unlock = keyboard.unlock.bind(keyboard)
    const keys = (window.lockLog = { granted: false, locks: 0, releases: 0, stopped: [] })
    keyboard.lock = async codes => {
      await lock(codes)
      keys.granted =
        !!document.fullscreenElement && ['KeyW', 'KeyA', 'KeyS', 'KeyD'].every(code => codes.includes(code))
      keys.locks++
    }
    keyboard.unlock = () => {
      unlock()
      keys.granted = false
      keys.releases++
    }
    window.addEventListener('keydown', e => {
      if (e.ctrlKey && e.defaultPrevented) keys.stopped.push(e.code)
    })
  })
  if (offline) {
    await key('f')
    await wait(() => !!document.fullscreenElement)
  } else {
    const start = Date.now()
    await page.locator('#home .watch').click()
    await wait(() => document.querySelector('#overlay').hidden)
    await after(page, 520)
    assert.ok(await page.evaluate(() => !document.pointerLockElement && !window.lockLog.locks))
    if (keep) await snapshot(page, label + '-iris')
    await wait(() => !document.querySelector('#overlay').hidden && !document.querySelector('#home').hidden)
    const elapsed = Date.now() - start
    assert.ok(elapsed > introSeconds * 1000 - 200 && elapsed < introSeconds * 1000 + 1300)
    assert.equal(await page.evaluate(() => window.lockLog.locks), 0)
    await key('i')
    await wait(() => document.querySelector('#overlay').hidden)
    await key('Space')
    await wait(() => !document.querySelector('#overlay').hidden && !document.querySelector('#home').hidden)
    console.log('Home replay returned to the menu on completion and skip, no input capture', elapsed, 'ms')
  }
  await key('m')
  await wait(() => document.querySelector('#audio-label').textContent === 'Audio off')
  await key('m')
  const before = Date.now()
  await enter(offline ? '#deploy' : '#quick')
  const ms = Date.now() - before
  if (offline)
    assert.ok(
      ms >= introSeconds * 1000 - 200 && ms <= introSeconds * 1000 + 1150,
      'Unexpected opening duration ' + ms,
    )
  await after(page, 381)
  // Read only the weapon labels the shipped HUD actually paints. Neither
  // build should need a developer hook to verify the sidearm handoff.
  await page.evaluate(() => {
    const hud = document.querySelector('#hud').getContext('2d')
    const text = hud.fillText.bind(hud)
    window.slotHint = ''
    hud.fillText = (label, ...args) => {
      if (label === 'SHRIKE' || label === 'PISTOL') window.slotHint = label
      text(label, ...args)
    }
  })
  await wait(() => window.slotHint === 'PISTOL')
  await key('2')
  await wait(() => window.slotHint === 'SHRIKE')
  await after(page, 294)
  await key('v')
  await after(page, 587)
  if (keep) await snapshot(page, label + '-shrike')
  await key('1')
  await wait(() => window.slotHint === 'PISTOL')
  await after(page, 273)
  await page.mouse.down({ button: 'right' })
  await after(page, 292)
  assert.match(await fps.textContent(), /^[1-9]\d* FPS$/)
  assert.equal(await fps.isVisible(), true)
  if (keep) await snapshot(page, label + '-optic')
  await page.mouse.down()
  await after(page, 27)
  await page.mouse.up()
  await page.mouse.up({ button: 'right' })
  await after(page, 484)
  await key('p')
  await wait(() => !document.querySelector('#pause').hidden && !document.pointerLockElement)
  assert.equal(await fps.textContent(), '')
  assert.match(await page.locator('#pause-text').textContent(), /1 drone/)
  assert.deepEqual(
    await page.evaluate(() => [window.lockLog.granted, window.lockLog.locks, window.lockLog.releases]),
    [false, 1, 1],
  )
  await enter('#resume')
  for (const [ctrl, directions] of [
    ['ControlLeft', 'ws'],
    ['ControlRight', 'ad'],
  ]) {
    await page.keyboard.down(ctrl)
    for (const direction of directions) await key(direction)
    await page.keyboard.up(ctrl)
  }
  assert.deepEqual(await page.evaluate(() => window.lockLog.stopped), [
    'ControlLeft',
    'KeyW',
    'KeyS',
    'ControlRight',
    'KeyA',
    'KeyD',
  ])
  assert.deepEqual(
    await page.evaluate(() => [
      window.lockLog.granted,
      window.lockLog.locks,
      window.lockLog.releases,
      !!document.pointerLockElement,
    ]),
    [true, 2, 1, true],
  )
  await fps.waitFor({ state: 'visible', timeout: 3000 })
  await key('h')
  await wait(() => document.querySelector('#hud').hidden)
  assert.equal(await fps.isVisible(), false)
  await key('h')
  await wait(() => !document.querySelector('#hud').hidden)
  assert.equal(await fps.isVisible(), true)
  await key('v')
  await after(page, 1104)
  if (keep) await snapshot(page, label + '-inspect')
  await key('p')
  await page.locator('#pause .home-button').click()
  assert.deepEqual(await page.evaluate(() => [window.lockLog.granted, window.lockLog.releases]), [false, 2])
  await key('f')
  await wait(() => !document.fullscreenElement && !document.querySelector('#home').hidden)
  if (!offline) {
    // A manually selected speed on the new scale must survive reloads.
    const sensitivity = page.locator('#set-sensitivity')
    await page.locator('#settings').click()
    assert.equal(await sensitivity.inputValue(), '1')
    assert.equal(await page.locator('#set-sensitivity + output').textContent(), '1.0×')
    await sensitivity.fill('0.8')
    await page.reload({ waitUntil: 'domcontentloaded' })
    await wait(() => document.body.classList.contains('loaded'))
    await page.locator('#settings').click()
    assert.equal(await sensitivity.inputValue(), '0.8')
  }
  console.log(label, 'passed', state, 'start to playable', ms, 'ms')
}
await checkArchive()
await inChrome(check, { local: 'release/Cold Start.html' })
await inChrome(check, { production: true, width: 1440, height: 900 })
