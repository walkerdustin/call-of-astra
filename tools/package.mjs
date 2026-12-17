// Produce a single-file edition from the tested Vite output, without a
// localhost server, cross-origin file reads or browser security overrides.
import { readFile, readdir, writeFile, mkdir } from 'node:fs/promises'
import { extname, join, relative, sep } from 'node:path'
import { createHash } from 'node:crypto'
import { fileURLToPath } from 'node:url'
import { zipSync } from 'three/examples/jsm/libs/fflate.module.js'

const root = fileURLToPath(new URL('../', import.meta.url))
const dist = join(root, 'dist')
const output = join(root, 'release', 'Cold Start.html')
const read = (p, encoding) => readFile(join(dist, p), encoding)
const uri = async (p, type) => 'data:' + type + ';base64,' + (await read(p)).toString('base64')
const mime = { '.png': 'image/png', '.pack': 'application/octet-stream', '.ogg': 'audio/ogg' }
const dirs = ['art', 'audio']
const parts = []
for (const dir of dirs) {
  const files = (await readdir(join(dist, dir))).sort()
  for (const name of files) {
    const type = mime[extname(name)]
    if (!type) continue
    const key = dir + '/' + name
    const body = (await read(key)).toString('base64')
    parts.push('asset(' + [key, type, body].map(s => JSON.stringify(s)).join(',') + ');')
  }
}

const dependencies = [
  'three',
  'three-mesh-bvh',
  '@fontsource/barlow-condensed',
  '@fontsource/teko',
  '@fontsource/ibm-plex-mono',
]
let licenses = 'ASTRA • COLD START\nThird-party notices\n'
for (const dep of dependencies) {
  const terms = await readFile(join(root, 'node_modules', dep, 'LICENSE'), 'utf8')
  licenses += '\n' + dep + '\n' + '='.repeat(dep.length) + '\n\n' + terms.trimEnd() + '\n'
}
await writeFile(join(dist, 'THIRD_PARTY.txt'), licenses)

let html = await read('index.html', 'utf8')
const script = html.match(/<script type="module"[^>]+src="([^"]+)"[^>]*><\/script>/)
const link = html.match(/<link rel="stylesheet"[^>]+href="([^"]+)"[^>]*>/)
if (!link || !script) throw Error('Missing built script or CSS')
let css = await read(link[1], 'utf8')
const js = await read(script[1], 'utf8')
if (js.includes('</script>')) throw Error('Unexpected raw closing tag in JavaScript')
for (const match of css.matchAll(/url\((?:["']?)\.\/([^\s()'"]+\.woff2)["']?\)/g)) {
  const url = await uri('assets/' + match[1], 'font/woff2')
  css = css.replace(match[0], () => 'url("' + url + '")')
}
const loader = function loadAssets() {
  const files = (window.__astraFiles = Object.create(null))
  function asset(key, type, encoded) {
    let bytes
    if (typeof Uint8Array.fromBase64 === 'function') bytes = Uint8Array.fromBase64(encoded)
    else {
      const data = atob(encoded)
      bytes = new Uint8Array(data.length)
      for (let i = 0; i < data.length; i++) bytes[i] = data.charCodeAt(i)
    }
    files[key] = URL.createObjectURL(new Blob([bytes], { type }))
  }
  // ASSETS
}
  .toString()
  .replace('// ASSETS', () => parts.join('\n'))
const pack = '<script>(' + loader + ')();document.currentScript.remove();</script>'
const attribution = '<script type="text/plain" id="licenses">' + licenses + '</script>'
html = html
  .replace('./mark.svg', await uri('mark.svg', 'image/svg+xml'))
  .replace(script[0], '')
  .replace(link[0], () => '<style>' + css + '</style>')
  .replace(
    '</body>',
    () => pack + '\n<script type="module">' + js + '\n</script>\n' + attribution + '\n</body>',
  )
if (/(?:href|src)="\.\/|url\(\.\//.test(html)) throw Error('Unresolved external reference')
await mkdir(join(root, 'release'), { recursive: true })
await writeFile(output, html)
const hash = createHash('sha256').update(html).digest('hex')
console.log('Portable game', output)
console.log(parts.length, 'bundled assets,', (Buffer.byteLength(html) / 1e6).toFixed(2), 'MB')
console.log('SHA-256', hash)

// Keep index.html at the archive root for drag-and-drop static hosts.
const files = {}
for (const entry of await readdir(dist, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue
  const path = relative(dist, join(entry.parentPath, entry.name)).split(sep).join('/')
  const level = /\.(?:png|pack|ogg|woff2)$/.test(path) ? 0 : 9
  files[path] = [await read(path), { level }]
}
const site = zipSync(files, { mtime: new Date(2000, 0, 1) })
await writeFile(join(root, 'release', 'Cold Start - Web.zip'), site)
console.log('Static site', Object.keys(files).length, 'files,', (site.length / 1e6).toFixed(2), 'MB')
