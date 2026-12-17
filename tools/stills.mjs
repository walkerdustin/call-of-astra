// Native PNG frames saved by the two capture passes, before video compression.
import { copyFile, mkdir } from 'node:fs/promises'

const frames = [
  ['hook-164', '01 - Vesper'],
  ['live-20', '02 - Flight deck'],
  ['live-100', '03 - Kestrel'],
  ['live-197', '04 - Sight'],
  ['live-208', '05 - Impact'],
  ['hook-46', '07 - Approach'],
  ['hook-96', '08 - Iris'],
  ['hook-333', '09 - Plant'],
  ['hook-365', '10 - Armed'],
  ['hook-433', '11 - Switch'],
  ['hook-474', '12 - Breach'],
  ['hook-552', '13 - Entry'],
]
await mkdir('release/Stills', { recursive: true })
for (const [source, name] of frames) {
  await copyFile('.work/' + source + '.png', 'release/Stills/' + name + '.png')
}
