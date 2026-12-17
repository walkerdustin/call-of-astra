import * as T from 'three'
import { file } from './files.ts'
import type { Anchor, Block } from './shared.ts'

export interface AssetInfo {
  name: string
  parts: { name: string; v: number; i: number }[]
  blocks: Block[]
  sprites: { pos: Anchor; color: number; size: number; power: number }[]
  nodes: Record<string, Anchor>
}
export type Model = { meta: AssetInfo; parts: Record<string, T.BufferGeometry> }
export type Textures = {
  mountain: T.Texture
  concrete: T.Texture
  noise: T.Texture
  atlas: T.Texture
  smoke: T.Data3DTexture
}

const path = (name: string) => file('art/' + name)

/** Decompress in the browser's streaming decoder, then use zero-copy typed views.
 *  tools/bake.py writes 32-byte interleaved vertices with a 4-byte aligned header.
 */
async function unpack(name: string) {
  const response = await fetch(path(name + '.pack'))
  if (!response.ok || !response.body) throw Error('Could not load ' + name)
  return new Response(response.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
}

export async function model(name: string): Promise<Model> {
  const buffer = await unpack(name)
  const header = new DataView(buffer).getUint32(0, true)
  const meta = JSON.parse(new TextDecoder().decode(new Uint8Array(buffer, 4, header))) as AssetInfo
  let offset = header + 4
  const parts: Record<string, T.BufferGeometry> = {}
  for (const { name, v, i } of meta.parts) {
    const geometry = new T.BufferGeometry()
    const pos = new T.InterleavedBuffer(new Float32Array(buffer, offset, v * 8), 8)
    const bytes = new T.InterleavedBuffer(new Uint8Array(buffer, offset, v * 32), 32)
    geometry.setAttribute('position', new T.InterleavedBufferAttribute(pos, 3, 0))
    // Use the same byte view for normals and UVs to avoid uploading duplicate full buffers.
    for (const [attr, start] of [
      ['packedNormal', 12],
      ['surface', 16],
      ['finish', 20],
      ['mark', 24],
      ['baked', 28],
    ] as const) {
      geometry.setAttribute(attr, new T.InterleavedBufferAttribute(bytes, 4, start, false))
    }
    offset += v * 32
    geometry.setIndex(new T.BufferAttribute(new Uint32Array(buffer, offset, i), 1))
    offset += i * 4
    geometry.computeBoundingSphere()
    parts[name] = geometry
  }
  if (offset !== buffer.byteLength) throw Error('Corrupt ' + name + ' data')
  return { meta, parts }
}

export async function textures(): Promise<Textures> {
  const loader = new T.TextureLoader()
  const load = async (name: string, repeat = true, aniso = 4) => {
    const t = await loader.loadAsync(path(name + '.png'))
    if (repeat) t.wrapS = t.wrapT = T.RepeatWrapping
    t.anisotropy = aniso
    return t
  }
  const [mountain, concrete, noise, atlas, volume] = await Promise.all([
    load('ridge', false, 2),
    load('aggregate', true, 8),
    load('patina', true, 4),
    load('stencils', false, 8),
    unpack('billow'),
  ])
  const smoke = new T.Data3DTexture(new Uint8Array(volume), 72 * 4, 60 * 4, 72 * 4)
  smoke.minFilter = smoke.magFilter = T.LinearFilter
  smoke.needsUpdate = true
  return { mountain, concrete, noise, atlas, smoke }
}
