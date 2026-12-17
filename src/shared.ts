/** World axes are Y up, with the player looking down -Z at the start. */
export const sun = [-0.76, 0.94, -0.5] as const
export const room = { halfWidth: 10, halfDepth: 14, roof: 9.6, spawnZ: 10.3 }
// The service bridge is directly behind the firing line. The final angle
// also defines the baked lighting and collision meshes of the open leaves.
export const bridge = { halfWidth: 3.88, end: 24.36 }
export const gate = { halfWidth: 1.38, z: 14.028, skin: 0.121, height: 3.018, portX: 0.55, portY: 1.936 }
export const hinges = [
  { side: -1, name: 'leafL', angle: 1.779 },
  { side: 1, name: 'leafR', angle: -1.636 },
] as const
// The reverse move and the first-person camera overlap to ease into a run.
export const pull = { hover: 3.33, join: 3.343, run: 3.878 } as const
// The animation and stereo mix share a 60 Hz timecode. Start on the iris,
// preserving the phase of the rotor, lighting and handoff to live play.
export const opening = { iris: 60 / 60, unfold: 123 / 60, plant: 333 / 60, blast: 465 / 60, end: 660 / 60 }
export const introSeconds = opening.end - opening.iris
export const rounds = [3, 4, 5]
export const capacity = 32
export const artwork = {
  steel: 0,
  concrete: 1,
  ground: 2,
  textile: 3,
  rubber: 4,
  paint: 5,
  label: 6,
  glass: 7,
  glow: 8,
  perforated: 9,
  carbon: 10,
  lens: 11,
  grip: 12,
  webbing: 13,
  drain: 14,
  display: 15,
  grate: 16,
  ceramic: 17,
  telemetry: 18,
  snow: 19,
} as const
export type Block = { x: number; z: number; w: number; d: number; h: number; y?: number }
export type Anchor = [number, number, number]
