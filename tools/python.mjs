// Use only the virtual environment local to this project.
import { spawnSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'

const bin = process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python'
const python = fileURLToPath(new URL('../.venv/' + bin, import.meta.url))
const run = spawnSync(python, ['-B', ...process.argv.slice(2)], { windowsHide: true, stdio: 'inherit' })
if (run.error) throw run.error
process.exitCode = run.status ?? 1
