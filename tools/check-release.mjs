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
    await wait(() => !!document.pointerLockElement)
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
    assert.equal(state.packaged, 54)
  }
  await after(page, 311)
  if (keep) await snapshot(page, label + '-title')
  await key('f')
  await wait(() => !!document.fullscreenElement)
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
  await enter('#resume')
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
  await key('f')
  await wait(() => !document.fullscreenElement && !document.querySelector('#home').hidden)
  if (!offline) {
    // Choosing 1.00× today must survive the old default's migration on reload.
    const sensitivity = page.locator('#set-sensitivity')
    await page.locator('#settings').click()
    assert.equal(await sensitivity.inputValue(), '0.8')
    await sensitivity.fill('1')
    await page.reload({ waitUntil: 'domcontentloaded' })
    await wait(() => document.body.classList.contains('loaded'))
    await page.locator('#settings').click()
    assert.equal(await sensitivity.inputValue(), '1')
  }
  console.log(label, 'passed', state, 'start to playable', ms, 'ms')
}
await checkArchive()
await inChrome(check, { local: 'release/Cold Start.html' })
await inChrome(check, { production: true, width: 1440, height: 900 })
