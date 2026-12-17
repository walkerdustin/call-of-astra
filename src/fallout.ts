import * as T from 'three'
import { clamp, random, ramp } from './math.ts'
import { gate } from './shared.ts'

const gravity = 15.8
export const fragmentCount = 94
const piece = new T.Object3D()

/** Fragments that survive the cutscene. Derive their initial velocities from
 * their resting points so the same arrangement is present after a skip. */
export class Fallout {
  private mesh: T.InstancedMesh
  private last = -1
  private pieces
  constructor(mesh: T.InstancedMesh) {
    this.mesh = mesh
    const rng = random(273674)
    const colors = [0x302a2a, 0x263344, 0x2d2726, 0x5d5e5e, 0x1e1a1b, 0x844223, 0x292d34]
    this.pieces = Array.from({ length: fragmentCount }, (_, i) => {
      const x = clamp(0.24 + (rng() - 0.5) * (1.09 + 1.66 * rng()), -1.071, 1.127)
      const z = gate.z + (i % 3 ? -1 : 1) * (0.351 + 2.68 * rng() ** 1.887)
      const size = 0.016 + 0.143 * rng() ** 3
      const origin = new T.Vector3(0.283 + (rng() - 0.5) * 0.291, 1.367 + (rng() - 0.5) * 0.19, gate.z)
      const spin = new T.Vector3(rng() - 0.5, rng() - 0.5, rng() - 0.5).normalize()
      const landing = 0.379 + 0.468 * rng()
      const vy = (0.5 * gravity * landing * landing - origin.y) / landing
      const velocity = new T.Vector3((x - origin.x) / landing, vy, (z - origin.z) / landing)
      const rest = new T.Quaternion().setFromEuler(new T.Euler(-1.571, 6.283 * rng(), 0, 'YXZ'))
      const width = 0.296 + rng() * 0.598
      mesh.setColorAt(i, new T.Color(colors[i % colors.length]))
      return { origin, velocity, spin, landing, rest, size, width }
    })
    mesh.count = this.pieces.length
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled = true
    mesh.boundingSphere = new T.Sphere(new T.Vector3(0, 1.25, gate.z), 4.26)
    this.at(3)
  }
  at(age: number) {
    this.mesh.visible = age >= 0
    if (age < 0) return
    const elapsed = Math.min(1.74, age)
    if (elapsed === this.last) return
    this.last = elapsed
    for (const [i, p] of this.pieces.entries()) {
      const { origin, velocity, spin, landing, size, rest, width } = p
      const t = Math.min(elapsed, landing)
      const dt = elapsed - t
      const skid = (1 - Math.exp(-dt * 8.46)) * 0.034
      piece.position.copy(origin).addScaledVector(velocity, t)
      piece.position.y -= 0.5 * gravity * t * t
      piece.position.x += skid * velocity.x
      piece.position.z += skid * velocity.z
      piece.position.y += 0.171 * Math.abs(Math.sin(dt * 13.53)) * Math.exp(-dt * 6.817) + size * 0.049 + 0.004
      piece.scale.set(size, size * width, size * 0.527)
      piece.quaternion.setFromAxisAngle(spin, (t * 4 + i) * 7.594)
      piece.quaternion.slerp(rest, ramp(0, 0.229, dt))
      piece.updateMatrix()
      this.mesh.setMatrixAt(i, piece.matrix)
    }
    this.mesh.instanceMatrix.needsUpdate = true
  }
}
