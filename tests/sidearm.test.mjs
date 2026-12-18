import test from 'node:test'
import assert from 'node:assert/strict'
import * as T from 'three'
import { Player } from '../src/player.ts'
import { handling, pistolReload } from '../src/loadout.ts'
import { idle, Input } from '../src/input.ts'
import { capacity } from '../src/shared.ts'
import { Casings } from '../src/casings.ts'

const rates = [30, 60, 90, 120, 165, 240]
const { capacity: pistolCapacity, interval: pistolInterval } = handling.shrike

function rig(hz = 120) {
  const events = [],
    p = new Player([])
  const tick = (c = {}) => p.tick(1 / hz, { ...idle(), ...c })
  p.event = e => events.push(e)
  function advance(seconds, c = {}) {
    for (let i = 0; i < Math.round(hz * seconds); i++) tick(c)
  }
  const swap = (select = 'swap') => {
    tick({ select })
    advance(0.41)
    assert.ok(!p.loadout.switching)
  }
  swap('shrike')
  assert.equal(p.pistol, true)
  assert.equal(p.ammo, pistolCapacity)
  events.length = 0
  return { p, tick, advance, swap, events }
}

test('weapon commands and mouse presses are sampled as edges, even between matching held states', () => {
  const keys = new Input()
  keys.down('Mouse0')
  assert.ok(keys.sample().pressed)
  assert.ok(!keys.sample().pressed)
  keys.up('Mouse0')
  keys.down('Mouse0')
  assert.ok(keys.sample().pressed)
  keys.down('Digit2')
  assert.equal(keys.sample().select, 'shrike')
  keys.down('Digit2')
  assert.equal(keys.sample().select, undefined)
  keys.down('KeyQ')
  keys.down('Digit1')
  assert.equal(keys.sample().select, 'kestrel')
  keys.wheel()
  assert.equal(keys.sample().select, 'swap')
  keys.wheel()
  keys.clear()
  assert.deepEqual(keys.sample(), idle())
})

test('one shot per press, short buffer and no repeats through a held trigger', () => {
  for (const hz of rates) {
    const { p, tick, advance } = rig(hz)
    tick({ shoot: true })
    assert.ok(p.canFire)
    p.fire(0.7)
    advance(0.11, { shoot: true })
    assert.ok(!p.canFire)
    tick({ shoot: true, pressed: true })
    let fired = 0
    for (let i = 0; i < hz; i++) {
      if (p.canFire) {
        fired++
        assert.ok(p.shotAge >= pistolInterval - 0.0001)
        p.fire(0.5)
      }
      tick({ shoot: true })
    }
    assert.equal(fired, 1)
    assert.equal(p.ammo, pistolCapacity - 2)
    assert.ok(Math.abs(p.pitchImpulse.value) < 0.00001)
  }
})

test('pistol irons reach their full zoom in 167 ms and sprint-to-fire keeps a single click', () => {
  for (const hz of rates) {
    const { p, tick, advance } = rig(hz)
    let i = 0
    while (p.aim !== 1 && i < hz) {
      tick({ aim: true })
      i++
    }
    assert.ok(i / hz >= 0.167 && i / hz < 0.167 + 1 / hz)
    const cam = new T.PerspectiveCamera()
    p.camera(cam, 0)
    assert.ok(Math.abs(cam.fov - 63 * 0.719) < 1e-5)
    advance(0.46, { ahead: 1, run: true })
    assert.ok(p.sprint > 0.96)
    let shots = 0
    for (let j = 0; j < hz / 2; j++) {
      tick({ ahead: 1, run: true, shoot: j === 0 })
      if (p.canFire) {
        assert.ok(p.sprint < 0.2 && j / hz < 0.123)
        shots++
        p.fire(0.2)
      }
    }
    assert.equal(shots, 1)
  }
})

test('aiming out of a sprint brings the pistol level without a zoom jump', () => {
  for (const hz of rates) {
    const { p, tick, advance } = rig(hz)
    const camera = new T.PerspectiveCamera()
    const run = { run: true, ahead: 1 }
    advance(0.6, run)
    assert.equal(p.carry, 1)
    p.camera(camera, 0)
    for (let i = 1; i <= Math.ceil(hz * 0.27); i++) {
      const before = camera.fov,
        carry = p.carry,
        aim = p.aim
      tick({ ...run, aim: true })
      p.camera(camera, i / hz)
      assert.ok(p.carry <= carry && p.aim >= aim)
      assert.ok(camera.fov <= before && (before - camera.fov) * hz < 210)
      if (i / hz >= 0.118) assert.equal(p.carry, 0)
      if (i / hz >= 0.167) assert.equal(p.aim, 1)
    }
    assert.ok(Math.abs(camera.fov - 63 * 0.719) < 1e-5)
  }
})

test('holding fire through a rifle-to-pistol swap still requires a new trigger press', () => {
  const { p, tick, advance, swap } = rig()
  swap()
  tick({ shoot: true })
  assert.ok(p.canFire)
  p.fire(0)
  tick({ select: 'shrike', shoot: true })
  advance(0.48, { shoot: true })
  assert.ok(p.pistol && !p.loadout.switching && !p.canFire)
  tick()
  tick({ shoot: true })
  assert.ok(p.canFire)
})

test('pausing after a buffered tap prevents a delayed shot on resume', () => {
  const { p, tick, advance } = rig()
  advance(0.5, { ahead: 1, run: true })
  tick({ shoot: true, pressed: true })
  assert.ok(!p.canFire && p.carry > 0.8)
  p.releaseTrigger()
  for (let i = 0; i < 30; i++) {
    tick()
    assert.ok(!p.canFire)
  }
  tick({ shoot: true })
  assert.ok(p.canFire)
})

test('independent magazines survive swaps, a mid-draw reversal, and a reset', () => {
  const { p, tick, advance, swap } = rig()
  p.fire(0)
  swap('kestrel')
  assert.equal(p.ammo, capacity)
  p.fire(0)
  p.fire(0)
  tick({ select: 'shrike' })
  advance(0.09)
  assert.ok(p.loadout.equipped > 0 && p.loadout.equipped < 1)
  tick({ select: 'kestrel' })
  advance(0.3)
  assert.ok(!p.pistol && !p.loadout.switching)
  assert.equal(p.ammo, capacity - 2)
  swap()
  assert.equal(p.ammo, pistolCapacity - 1)
  p.reset()
  assert.ok(!p.pistol && !p.loadout.switching)
  assert.equal(p.ammo, capacity)
  swap()
  assert.equal(p.ammo, pistolCapacity)
})

test('both reloads commit only on insertion, the slide release only plays from empty', () => {
  for (const hz of rates)
    for (const empty of [false, true]) {
      const { p, tick, events } = rig(hz)
      const initial = (p.ammo = empty ? 0 : 3)
      const time = empty ? pistolReload.empty : pistolReload.tactical
      let i = 0
      do {
        tick({ reload: true, shoot: true })
        i++
        assert.equal(p.ammo, i / hz + 0.0001 >= pistolReload.seat ? pistolCapacity : initial)
        assert.ok(!p.canFire)
      } while (p.reload && i / hz < 1.6)
      assert.ok(i / hz >= time - 0.0001 && i / hz < time + 1 / hz)
      assert.deepEqual(events, empty ? ['latch', 'grab', 'seat', 'release'] : ['latch', 'grab', 'seat'])
      tick({})
      tick({ shoot: true })
      assert.ok(p.canFire)
    }
})

test('swapping out of a reload preserves exactly the rounds already seated', () => {
  for (const delay of [0.04, 0.21, 0.618, 0.761, 0.795, 0.931, 1.08]) {
    const { p, tick, advance, swap } = rig()
    p.ammo = 4
    tick({ reload: true })
    advance(delay)
    swap()
    assert.equal(p.reload, 0)
    assert.equal(p.ammo, capacity)
    swap()
    assert.equal(p.ammo, delay < pistolReload.seat ? 4 : pistolCapacity)
  }
})

test('a last-round kill holds the action open through the victory beat', () => {
  const { p } = rig()
  p.ammo = 1
  p.fire(0)
  for (let i = 0; i < 180; i++) p.tick(1 / 120, idle(), 1, true)
  assert.equal(p.reload, 0)
  assert.equal(p.ammo, 0)
})

test('brass retains momentum in room coordinates, plays one impact, and clears on restart', () => {
  const world = new T.Scene()
  const cases = new Casings(
    { world, surface: () => new T.MeshBasicMaterial() },
    new T.BoxGeometry(0.012, 0.012, 0.024),
  )
  let hits = 0
  cases.touch = () => hits++
  cases.eject(0, new T.Vector3(1, 1.62, 0), new T.Quaternion(), new T.Vector3(0, 0, -1.34))
  cases.draw(0)
  assert.ok(!world.children[0].visible)
  cases.draw(0.11)
  const { position } = world.children[0]
  assert.ok(position.x > 1.17 && position.y > 1.62 && position.z < 0)
  for (let i = 12; i < 205; i++) {
    cases.draw(i * 0.01)
    assert.ok(position.y > 0)
  }
  assert.equal(hits, 1)
  cases.reset()
  assert.ok(world.children.every(c => !c.visible))
})
