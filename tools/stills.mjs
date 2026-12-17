// Native PNG frames saved by the two capture passes, before video compression.
import { copyFile, mkdir } from 'node:fs/promises'

const frames = [
  ['hook-104', '01 - Vesper'],
  ['live-20', '02 - Flight deck'],
  ['live-100', '03 - Kestrel'],
  ['live-197', '04 - Sight'],
  ['live-208', '05 - Impact'],
  ['hook-192', '07 - Approach'],
  ['hook-36', '08 - Iris'],
  ['hook-273', '09 - Plant'],
  ['hook-305', '10 - Armed'],
  ['hook-373', '11 - Switch'],
  ['hook-414', '12 - Breach'],
  ['hook-492', '13 - Entry'],
]
await mkdir('release/Stills', { recursive: true })
for (const [source, name] of frames) {
  await copyFile('.work/' + source + '.png', 'release/Stills/' + name + '.png')
}
