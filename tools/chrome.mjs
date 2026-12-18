/** Local Chrome harness. A temporary browser profile keeps saves and settings
 * out of the user's normal session. No system volume changes or desktop input.
 */
import { chromium } from 'playwright-core'
import { mkdir } from 'node:fs/promises'
import { pathToFileURL } from 'node:url'
import { resolve } from 'node:path'

export async function inChrome(
  fn,
  { width = 1920, height = 1080, mode = 'qa', local, production = false, plugins = [], phone = false } = {},
) {
  await mkdir('.work', { recursive: true })
  let url, server, browser
  try {
    if (local) url = pathToFileURL(resolve(local)).href
    // Capture plugins need their own local frame receiver.
    else if (process.env.ASTRA_ORIGIN && !plugins.length) url = process.env.ASTRA_ORIGIN + '/?' + mode
    else {
      const vite = await import('vite')
      const host = '127.0.0.1'
      const network = { host, port: 5178, strictPort: false, open: false }
      if (production) server = await vite.preview({ preview: network, logLevel: 'error' })
      else {
        server = await vite.createServer({
          plugins,
          server: { ...network, hmr: false, watch: null },
          logLevel: 'error',
        })
        await server.listen()
      }
      url = server.resolvedUrls.local[0] + '?' + mode
    }
    browser = await chromium.launch({
      channel: 'chrome',
      headless: true,
      args: [
        '--enable-gpu',
        '--mute-audio',
        '--disable-background-timer-throttling',
        '--disable-renderer-backgrounding',
      ],
    })
    // A phone profile emulates a dense touch screen with mobile viewport rules.
    const page = await browser.newPage(
      phone
        ? { viewport: { width, height }, deviceScaleFactor: 3, hasTouch: true, isMobile: true }
        : { viewport: { width, height }, deviceScaleFactor: 1 },
    )
    // On Windows a headless window granted raw mouse input can receive physical
    // deltas from outside the test. Exercise Chrome's standard pointer lock path
    // in the automated profile only. The game still handles the lock and events.
    await page.addInitScript(() => {
      const lock = HTMLCanvasElement.prototype.requestPointerLock
      HTMLCanvasElement.prototype.requestPointerLock = function (options) {
        if (options?.unadjustedMovement) {
          return Promise.reject(new DOMException('Standard mouse in test profile', 'NotSupportedError'))
        }
        return lock.call(this, options)
      }
    })
    const errors = []
    page.on('pageerror', err => errors.push(err.message))
    page.on('requestfailed', r => errors.push('Request failed ' + r.url().slice(0, 120)))
    page.on('console', m => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 600))
      if (m.type() === 'warning') console.warn(m.text().slice(0, 510))
    })
    if (local) await page.route(/^https?:/, r => r.abort())
    const before = Date.now()
    await page.goto(url, { waitUntil: 'domcontentloaded' })
    await page.waitForFunction(
      () => document.body.classList.contains('loaded') || !document.querySelector('#retry').hidden,
      undefined,
      { timeout: 30000 },
    )
    const failure = await page.evaluate(() =>
      document.querySelector('#retry').hidden ? '' : document.querySelector('#status').textContent,
    )
    if (failure) throw Error(failure)
    console.log('Chrome', browser.version(), [width, height].join('×'), 'ready in', Date.now() - before, 'ms')
    if (!local && !production) {
      const gpu = await page.evaluate(() => {
        const gl = game.stage.renderer.getContext()
        const info = gl.getExtension('WEBGL_debug_renderer_info')
        return info ? gl.getParameter(info.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)
      })
      console.log(gpu)
    }
    const result = await fn(page)
    if (errors.length) throw Error(errors.join('\n'))
    return result
  } finally {
    await browser?.close()
    await server?.close()
  }
}

export const snapshot = (page, name) => page.screenshot({ path: '.work/' + name + '.png' })
export const frame = page => page.evaluate(() => new Promise(r => requestAnimationFrame(() => r(true))))
export const after = async (page, ms) => page.waitForTimeout(ms)
