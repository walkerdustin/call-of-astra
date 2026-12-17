import { Ray, Vector3 } from 'three'
import { opening, gate, bridge, hinges, room, rounds } from '../src/shared.ts'
import { idle } from '../src/input.ts'
import { strike } from '../src/kit.ts'

export function checkOpening(game) {
  const { director, stage, fx, player, drill, weapon } = game
  const { camera, leaves, shared } = stage
  const look = stage.post.look
  const kit = director.entry.kit
  const check = (condition, label) => {
    if (!condition) throw Error(label)
  }
  const checkGPU = () => check(stage.renderer.getContext().getError() === 0, 'WebGL error')
  const finalState = () => {
    check(!kit.props.visible && shared.contact.value.w === 0, 'Breach gear leaked into play')
    check(leaves.every(door => door.rotation.y === 0) && shared.burn.value === 1, 'Entrance blocked')
    check(stage.torn.visible && !stage.intact.visible, 'Damage missing from shot panel')
    check(
      look.plumeAge.value < 0 && look.bars.value === 0 && look.flash.value === 0,
      'Cinematic post effects in play',
    )
    check(player.position.z === room.spawnZ && player.ammo === 32, 'Spawn was altered')
    check(!drill.armed && !drill.stats.kills && !drill.stats.shots, 'Unexpected live score')
    check(drill.targets.filter(a => a.pod.root.visible).length === rounds[0], 'First wave incomplete')
    check(stage.hands.visible, 'Missing weapon')
    checkGPU()
  }
  game.menu.show(null)
  director.reset()
  let last = null,
    maxMove = 0,
    maxTurn = 0,
    portError = 0,
    crossings = 0
  const frame = t => {
    game.time = director.frame(t)
    return game.time
  }
  const inspect = new Set(
    [
      0.6, 1.3, 1.6, 2.1, 2.7, 3.3, 3.7, 4.2, 5.55, 5.95, 6.1, 6.6, 7.15, 7.65, 7.75, 7.9, 8.2, 9.5, 10.6, 11,
    ].map(t => Math.round(t * 120)),
  )
  for (let i = 0; i <= opening.end * 120; i++) {
    const t = frame(i / 120)
    const point = camera.position
    if (last && t !== opening.iris) {
      const move = last.p.distanceTo(point)
      const turn = last.q.angleTo(camera.quaternion)
      check(
        move < 0.36 && turn < 0.071 && Math.abs(last.f - camera.fov) < 1.9,
        'Lens jumped at ' + t + ' ' + [move, turn, last.f - camera.fov].join(','),
      )
      maxMove = Math.max(maxMove, move)
      maxTurn = Math.max(maxTurn, turn)
      if ((last.p.z - gate.z) * (point.z - gate.z) < 0) crossings++
    }
    last = { p: point.clone(), q: camera.quaternion.clone(), f: camera.fov }
    if (t < opening.iris) check(point.z > room.halfDepth && stage.hands.visible, 'Not in first person outside')
    if (t >= opening.iris && t < opening.unfold)
      check(point.distanceTo(drill.targets[0].position) < 1.21, 'Missing the iris close-up')
    if (t < opening.blast) {
      check(
        leaves.every((door, j) => Math.abs(door.rotation.y + hinges[j].angle) < 1e-7),
        'Door opened before impact',
      )
      check(stage.intact.visible && !stage.torn.visible, 'Panel broke early')
      if (Math.abs(point.z - gate.z) < 0.21)
        portError = Math.max(portError, Math.hypot(point.x - gate.portX, point.y - gate.portY))
    }
    if (t >= opening.plant && t < opening.blast)
      check(
        kit.charge.visible && kit.charge.position.distanceTo(strike) < 1e-6,
        'Pack slipped from door at ' + t,
      )
    if (t === 6.1) check(kit.nodes.readout.visible && kit.nodes.pip4.visible, 'Pack did not activate')
    if (t === 7.15) check(kit.remote.visible && !kit.planting.visible && point.x > 2, 'Did not move to cover')
    if (t === 7.65) check(kit.nodes.button.position.z < 0.028, 'No switch press')
    if (t === 7.75)
      check(
        !kit.charge.visible && fx.bits.length > 250 && point.x > 2 && point.z > 17,
        'Expected blast from cover',
      )
    if (t > 8.6)
      check(
        leaves.every(door => Math.abs(door.rotation.y) < 0.04),
        'Door did not settle',
      )
    if (t >= opening.unfold)
      check(drill.targets.filter(a => a.pod.root.visible).length === 3, 'Drone went missing at ' + t)
    check(
      !drill.stats.shots &&
        !drill.stats.kills &&
        !fx.traces.length &&
        drill.targets.every(d => d.status !== 'out'),
      'Premature shot',
    )
    if (inspect.has(i)) {
      stage.draw(t)
      checkGPU()
    }
  }
  check(crossings === 2 && portError < 0.04, 'Lens missed the inspection port')
  const end = {
    camera: camera.position.clone(),
    q: camera.quaternion.clone(),
    gun: weapon.root.position.clone(),
    grip: weapon.root.quaternion.clone(),
    fov: camera.fov,
    targets: drill.targets.map(d => d.position.clone()),
  }
  game.start(true)
  game.play(0, idle())
  finalState()
  const gaps = {
    eye: end.camera.distanceTo(camera.position),
    rotation: end.q.angleTo(camera.quaternion),
    grip: end.gun.distanceTo(weapon.root.position),
    angle: end.grip.angleTo(weapon.root.quaternion),
    lens: Math.abs(end.fov - camera.fov),
    targets: Math.max(...drill.targets.slice(0, 3).map((d, j) => d.position.distanceTo(end.targets[j]))),
  }
  check(Math.max(...Object.values(gaps)) < 0.001, 'Visible jump on handoff ' + JSON.stringify(gaps))
  for (const t of [0.45, 1.42, 3.28, 5.4, 6.2, 7.52, 7.82, 8.93, 10.7]) {
    director.reset()
    stage.draw(frame(t))
    game.start(false)
    game.play(1 / 60, idle())
    finalState()
    check(!fx.bits.length, 'Debris after skip')
  }
  // Fire through the torn opening, then just to its side. A collision plane
  // left behind by the pristine panel would catch both rays.
  const hinge = hinges.find(h => h.side > 0)
  const normal = new Vector3(0, 0, 1).applyAxisAngle(new Vector3(0, 1, 0), hinge.angle)
  const probe = u => {
    const hole = new Vector3(u - gate.halfWidth, 1.368, 0).applyAxisAngle(new Vector3(0, 1, 0), hinge.angle)
    hole.add(new Vector3(gate.halfWidth, 0, gate.z))
    const origin = hole.clone().addScaledVector(normal, 0.86)
    const ray = new Ray(origin, normal.clone().negate())
    return drill.cast(ray).point.distanceTo(origin)
  }
  const through = probe(0.294),
    steel = probe(0.654)
  check(through > 1.3 && steel < 0.85, 'Unexpected hole/plate hit distances ' + [through, steel])
  const walk = (seconds, control) => {
    for (let i = 0; i < seconds * 60; i++) player.tick(1 / 60, { ...idle(), ...control })
    return player.position.toArray()
  }
  const back = walk(5, { ahead: -1 })
  check(back[2] > bridge.end - 0.69 && back[2] < bridge.end - 0.3, 'Cannot reach end of bridge')
  const entry = walk(3, { ahead: 1, run: true })
  check(entry[2] < room.spawnZ, 'Cannot re-enter hangar')
  player.reset()
  walk(0.76, { ahead: -1 })
  const wall = walk(1, { side: 1 })
  check(wall[0] < gate.halfWidth && wall[0] > 0.82, 'Passed through the open leaf ' + wall)
  return {
    duration: opening.end,
    maxMove,
    maxTurn,
    portError,
    crossings,
    gaps,
    through,
    steel,
    back,
    entry,
    wall,
  }
}
