import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { Spring } from '../src/math.ts'
import { Player, reloadTime, interval, separate } from '../src/player.ts'
import { Input, idle } from '../src/input.ts'
import { Drill, droneHit, grade, accuracy, bonus } from '../src/drill.ts'
import { capacity, room, rounds } from '../src/shared.ts'
import { clock } from '../src/menu.ts'

function close(x, y, e = 1e-6) {
  assert.ok(Math.abs(x - y) < e, 'Expected ' + y + ', got ' + x)
}

test('recoil springs agree at different frame rates and settle at rest', () => {
  const fast = new Spring(1070, 19),
    slow = new Spring(1070, 19)
  for (const s of [fast, slow]) s.kick(0.762)
  for (let i = 0; i < 36; i++) fast.update(1 / 240)
  for (let i = 0; i < 9; i++) slow.update(1 / 60)
  close(fast.value, slow.value, 1e-12)
  close(fast.velocity, slow.velocity, 1e-12)
  close(fast.update(1), 0)
})

test('short clicks are consumed exactly once, motion is relative, pause clears holds', () => {
  const input = new Input()
  input.down('Mouse0')
  input.up('Mouse0')
  input.motion(18, -2)
  input.motion(2, -3)
  input.down('KeyW')
  input.down('Mouse2')
  const s = input.sample()
  assert.deepEqual(s, { ...idle(), ahead: 1, shoot: true, pressed: true, aim: true, dx: 20, dy: -5 })
  assert.deepEqual(input.sample(), { ...idle(), ahead: 1, aim: true })
  input.clear()
  assert.deepEqual(input.sample(), idle())
})

test('opposite directions cancel and multiple bindings do not double the movement', () => {
  const i = new Input()
  for (const key of ['KeyW', 'ArrowUp', 'ArrowLeft', 'KeyD']) i.down(key)
  assert.deepEqual(i.sample(), { ...idle(), ahead: 1 })
  i.up('KeyW')
  i.up('KeyD')
  assert.deepEqual(i.sample(), { ...idle(), ahead: 1, side: -1 })
  i.down('KeyS')
  assert.deepEqual(i.sample(), { ...idle(), side: -1 })
})

test('either Ctrl, C and the X toggle combine with all four movement keys', () => {
  for (const [key, ahead, side] of [
    ['KeyW', 1, 0],
    ['KeyA', 0, -1],
    ['KeyS', -1, 0],
    ['KeyD', 0, 1],
  ]) {
    const input = new Input()
    input.down(key)
    const moving = { ...idle(), ahead, side }
    for (const hold of ['ControlLeft', 'ControlRight', 'KeyC']) {
      input.down(hold)
      assert.deepEqual(input.sample(), { ...moving, crouch: true })
      input.up(hold)
      assert.deepEqual(input.sample(), moving)
    }
    input.down('KeyX')
    input.down('KeyX')
    input.up('KeyX')
    assert.deepEqual(input.sample(), { ...moving, crouch: true })
    assert.equal(input.sample().crouch, true)
    input.down('KeyX')
    assert.deepEqual(input.sample(), moving)
    input.up('KeyX')
    input.down('KeyX')
    input.clear()
    assert.deepEqual(input.sample(), idle())
  }
})

test('overlapping crouch keys stay down until the last release and clear on pause', () => {
  const i = new Input()
  i.down('KeyX')
  i.up('KeyX')
  i.down('ControlLeft')
  i.down('ControlRight')
  i.up('ControlLeft')
  assert.equal(i.sample().crouch, true)
  i.up('ControlRight')
  assert.deepEqual(i.sample(), idle())
  i.down('ControlRight')
  i.down('KeyW')
  i.clear()
  assert.deepEqual(i.sample(), idle())
})

test('1.0 is the old 0.30 at hip and through the sight, with linear scaling', () => {
  for (const aim of [false, true]) {
    const p = new Player([])
    p.aimT = p.aim = Number(aim)
    p.tick(1 / 60, { ...idle(), aim, dx: 100 })
    close(p.yaw, -0.054 * (aim ? 0.604 : 1))
    p.tick(1 / 60, { ...idle(), aim, dx: -100 }, 1)
    close(p.yaw, 0)
    p.tick(1 / 60, { ...idle(), aim, dx: 50 }, 2)
    close(p.yaw, -0.054 * (aim ? 0.604 : 1))
    p.tick(1 / 60, { ...idle(), aim, dx: -200 }, 0.5)
    close(p.yaw, 0)
  }
})

test('repeated aim reversals keep camera changes bounded and settle fully', () => {
  for (const hz of [60, 120, 165, 240]) {
    const p = new Player([]),
      lens = new T.PerspectiveCamera()
    let last = 0
    for (let i = 0; i < 2 * hz; i++) {
      const aim = Math.floor((i * 8) / hz) % 2 === 0
      p.tick(1 / hz, { ...idle(), aim })
      p.camera(lens, i / hz)
      assert.ok(p.aim >= 0 && p.aim <= 1)
      assert.ok(Math.abs(last - p.aim) < 8.4 / hz)
      assert.ok(lens.fov >= 63 * 0.667 - 0.001 && lens.fov <= 63)
      last = p.aim
    }
    for (let i = 0; i < hz / 2; i++) p.tick(1 / hz, { ...idle(), aim: true })
    assert.equal(p.aim, 1)
    for (let i = 0; i < hz / 2; i++) p.tick(1 / hz, idle())
    assert.equal(p.aim, 0)
  }
})

test('aim uses the same timing and field of view across frame rates', () => {
  for (const hz of [30, 60, 90, 120, 165, 240]) {
    const p = new Player([]),
      c = new T.PerspectiveCamera()
    let last = 0,
      n = 0
    while (p.aim < 1 && n < hz) {
      p.tick(1 / hz, { ...idle(), aim: true })
      assert.ok(p.aim > last)
      last = p.aim
      n++
    }
    assert.ok(n / hz >= 0.224 && n / hz <= 0.224 + 1 / hz)
    p.camera(c, n / hz)
    close(c.fov, 63 * 0.667)
    n = 0
    while (p.aim > 0 && n < hz) {
      p.tick(1 / hz, idle())
      n++
    }
    assert.ok(n / hz >= 0.181 && n / hz <= 0.181 + 1 / hz)
    p.camera(c, 1)
    close(c.fov, 63)
  }
})

test('interrupting an inspection lowers it smoothly and keeps a buffered shot', () => {
  for (const hz of [60, 144, 240]) {
    const p = new Player([])
    p.tick(1 / hz, { ...idle(), inspect: true })
    for (let i = 0; i < hz; i++) p.tick(1 / hz, idle())
    assert.equal(p.inspectionWeight, 1)
    p.tick(1 / hz, { ...idle(), shoot: true })
    assert.ok(p.inspectionWeight > 0 && p.inspectionWeight < 1)
    assert.equal(p.canFire, false)
    let shots = 0
    for (let i = 0; i < hz / 2; i++) {
      p.tick(1 / hz, idle())
      if (p.canFire) {
        p.fire(0.5)
        shots++
      }
    }
    assert.equal(shots, 1)
    assert.equal(p.ammo, capacity - 1)
    assert.equal(p.inspect, 0)
  }
})

test('continuous fire has a stable cadence and auto-reloads on the audio markers', () => {
  for (const hz of [60, 120, 144, 240]) {
    const p = new Player([]),
      events = [],
      fired = []
    p.event = e => events.push(e)
    for (let i = 0; i < hz * 5; i++) {
      p.tick(1 / hz, { ...idle(), shoot: fired.length < capacity })
      if (p.canFire) {
        p.fire(0)
        fired.push(i / hz)
      }
    }
    assert.equal(fired.length, capacity)
    close(fired.at(-1), interval * (capacity - 1), 1 / hz + 0.0001)
    assert.deepEqual(events, ['swap', 'empty', 'seal', 'ready'])
    assert.equal(p.ammo, capacity)
    assert.equal(p.reload, 0)
  }
})

test('reload blocks a held trigger, ignores repetition and returns control', () => {
  const p = new Player([])
  p.tick(0.01, { ...idle(), reload: true })
  assert.equal(p.reload, 0)
  p.ammo = 1
  for (let i = 0; i < reloadTime * 100 - 1; i++) {
    p.tick(0.01, { ...idle(), shoot: true, reload: true })
    assert.equal(p.canFire, false)
  }
  p.tick(0.011, { ...idle(), shoot: true })
  assert.equal(p.ammo, capacity)
  assert.ok(p.canFire)
})

test('sliding and sprinting cannot tunnel through a narrow post or the room walls', () => {
  const block = { x: 0, z: 5, w: 1, d: 0.035, h: 2 }
  const p = new Player([block])
  for (let i = 0; i < 55; i++) p.tick(0.083, { ...idle(), ahead: 1, run: true })
  close(p.position.z, 5 + block.d / 2 + 0.321)
  for (let i = 0; i < 77; i++) p.tick(0.083, { ...idle(), ahead: 1, side: 1, run: true })
  assert.ok(p.position.x < room.halfWidth && p.position.x > 8)
  assert.ok(p.position.z > -room.halfDepth && p.position.z < -12)
  const corner = new T.Vector3(0.526, 0, 5.044)
  separate(corner, block)
  close(Math.hypot(corner.x - 0.5, corner.z - 5.0175), 0.321)
})

test('jump has one takeoff and landing, and cannot double jump', () => {
  const p = new Player([]),
    events = []
  p.event = e => events.push(e)
  let peak = 0
  for (let i = 0; i < 100; i++) {
    p.tick(0.01, { ...idle(), jump: i === 0 || i === 20 })
    peak = Math.max(peak, p.position.y)
  }
  assert.ok(peak > 0.57 && peak < 0.66)
  assert.equal(p.position.y, 0)
  assert.deepEqual(events, ['stride', 'land'])
})

test('iris, shell, banking rotor and clear space are distinct', () => {
  const root = new T.Object3D()
  const ray = (x, y) => new T.Ray(new T.Vector3(x, y, 5), new T.Vector3(0, 0, -1))
  assert.ok(droneHit(ray(0, 0), root).core)
  assert.equal(droneHit(ray(0.248, 0), root).core, false)
  assert.ok(droneHit(ray(0.61, 0.04), root).distance < 5)
  root.rotation.z = Math.PI / 2
  assert.ok(droneHit(ray(0, 0.61), root).distance < 5)
  assert.equal(droneHit(ray(0.61, 0), root).distance, Infinity)
  assert.equal(droneHit(ray(0, 1.3), root).distance, Infinity)
})

function range(wallZ = -12) {
  const panel = new T.BoxGeometry(15, 9, 0.21).translate(0, 2, wallZ)
  const markers = {
    eye: [0, 0, 0.341],
    port: [-0.302, 0.043, -0.042],
    starboard: [0.302, 0.043, -0.042],
    portFan: [-0.613, 0.068, -0.057],
    starboardFan: [0.613, 0.068, -0.057],
  }
  const drone = { parts: {}, meta: { nodes: markers } }
  const stage = {
    world: new T.Scene(),
    surface: () =>
      new T.ShaderMaterial({ uniforms: { charge: { value: 1 }, damage: { value: 0 }, lid: { value: 0 } } }),
  }
  const events = []
  const drill = new Drill(stage, { parts: { hangar: panel } }, drone, e => events.push(e))
  const cam = new T.PerspectiveCamera(),
    p = new Player([])
  p.camera(cam, 0)
  drill.reset()
  drill.tick(0.016, 0.016, cam, false)
  return { p, drill, cam, events }
}

test('a Shrike round breaks the hull, clipping a rotor needs a second hit and the iris keeps its bonus', () => {
  for (const [x, score] of [
    [0, 150],
    [0.236, 100],
    [0.62, 0],
  ]) {
    const { p, drill, cam } = range()
    p.tick(0.15, { ...idle(), select: 'shrike' })
    p.tick(0.22, idle())
    p.aim = 1
    cam.lookAt(drill.targets[0].position.clone().add(new T.Vector3(x, 0, 0)))
    const hit = drill.shoot(cam, p)
    assert.equal(hit.killed, score > 0)
    assert.equal(hit.core, x === 0)
    assert.equal(drill.stats.score, score)
    if (!score) assert.equal(drill.shoot(cam, p).score, 100)
  }
})

test('solid scenery blocks hits, and floor impacts land at height zero', () => {
  const { p, drill, cam } = range(5)
  const contact = drill.shoot(cam, p)
  assert.equal(contact.drone, null)
  close(contact.point.z, 5.105)
  assert.equal(drill.stats.kills, 0)
  const floor = drill.cast(new T.Ray(cam.position.clone(), new T.Vector3(0, -1, 0)))
  close(floor.point.y, 0)
  assert.equal(floor.normal.y, 1)
})

test('clock waits for movement, body hits take two pulses, a miss resets the chain', () => {
  const { p, drill, cam } = range()
  for (let i = 0; i < 64; i++) drill.tick(0.016, 1 + i * 0.016, cam, false)
  assert.equal(drill.stats.seconds, 0)
  drill.tick(0.01, 2.1, cam, true)
  close(drill.stats.seconds, 0.01)
  p.aim = 1
  const pod = drill.targets[0]
  cam.lookAt(pod.position.clone().add(new T.Vector3(0.59, 0, 0)))
  assert.equal(drill.shoot(cam, p).killed, false)
  assert.equal(pod.health, 1)
  assert.equal(drill.shoot(cam, p).killed, true)
  assert.equal(drill.stats.score, 100)
  assert.equal(drill.stats.chain, 1)
  cam.lookAt(0, 8, 2)
  assert.equal(drill.shoot(cam, p).drone, null)
  assert.equal(drill.stats.chain, 0)
  assert.equal(accuracy(drill.stats), 67)
})

test('three waves deliver a single completion, award bonuses once and reset cleanly', () => {
  const { p, drill, cam, events } = range()
  p.aim = 1
  let t = 0,
    subtotal = 0
  const tick = () => drill.tick(0.01, (t += 0.01), cam, true)
  for (const n of rounds) {
    while (drill.intermission > 0 || drill.waveAge < 2.228) tick()
    assert.equal(drill.remaining, n)
    for (const target of drill.targets.slice(0, n)) {
      cam.lookAt(target.position)
      const hit = drill.shoot(cam, p)
      assert.ok(hit.core && hit.killed)
      subtotal += hit.score
    }
  }
  assert.equal(drill.done, true)
  assert.equal(drill.stats.kills, 12)
  assert.equal(drill.stats.score, subtotal + bonus(drill.stats))
  assert.equal(grade(drill.stats), 'S')
  const final = { ...drill.stats }
  tick()
  tick()
  assert.deepEqual(drill.stats, final)
  assert.deepEqual(
    events.filter(e => e !== 'lift'),
    ['activate', 'clear', 'wave', 'clear', 'wave', 'finish'],
  )
  drill.reset()
  assert.equal(drill.armed, false)
  assert.equal(drill.stats.score, 0)
  assert.equal(drill.remaining, 3)
})

test('timer rounds down consistently at minute boundaries', () => {
  assert.equal(clock(0, true), '00:00.0')
  assert.equal(clock(59.999, true), '00:59.9')
  assert.equal(clock(60.05, true), '01:00.0')
  assert.equal(clock(121.26, true), '02:01.2')
})
