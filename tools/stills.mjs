// Native PNG frames saved by the two capture passes, before video compression.
import { copyFile, mkdir } from 'node:fs/promises'

const frames = [
  ['hook-182', '01 - Vesper'],
  ['live-20', '02 - Flight deck'],
  ['live-100', '03 - Kestrel'],
  ['live-197', '04 - Sight'],
  ['live-208', '05 - Impact'],
]
await mkdir('release/Stills', { recursive: true })
for (const [source, name] of frames) {
  await copyFile('.work/' + source + '.png', 'release/Stills/' + name + '.png')
}
