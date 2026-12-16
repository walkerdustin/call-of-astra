import { spawn, execFileSync } from 'node:child_process'
import { once } from 'node:events'

const python = process.platform === 'win32' ? '.venv/Scripts/python.exe' : '.venv/bin/python'
export const ffmpeg =
  process.env.FFMPEG ??
  execFileSync(python, ['-c', 'import imageio_ffmpeg;print(imageio_ffmpeg.get_ffmpeg_exe())'], {
    encoding: 'utf8',
    windowsHide: true,
  }).trim()

export const color = [
  '-pix_fmt',
  'yuv420p',
  '-colorspace',
  'bt709',
  '-color_primaries',
  'bt709',
  '-color_trc',
  'bt709',
  '-movflags',
  '+faststart',
]
export function encode(args) {
  const child = spawn(ffmpeg, ['-hide_banner', '-loglevel', 'error', '-y', ...args], {
    stdio: ['pipe', 'ignore', 'inherit'],
    windowsHide: true,
  })
  const done = once(child, 'close').then(([code]) => {
    if (code !== 0) throw Error('FFmpeg exited with code ' + code)
  })
  // Pipe errors can also signal a rejected input. Surface the process status.
  let failure
  child.stdin.on('error', e => (failure = e))
  done.catch(e => (failure = e))
  return {
    async frame(bytes) {
      if (failure) throw failure
      if (!child.stdin.write(bytes)) await Promise.race([once(child.stdin, 'drain'), done])
    },
    finish() {
      child.stdin.end()
      return done
    },
  }
}
