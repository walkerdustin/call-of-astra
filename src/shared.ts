/** World axes are Y up, with the player looking down -Z at the start. */
export const sun = [-0.76, 0.94, -0.5] as const
export const room = { halfWidth: 10, halfDepth: 14, roof: 9.6, spawnZ: 10.3 }
export const introSeconds = 5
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
} as const
export type Block = { x: number; z: number; w: number; d: number; h: number; y?: number }
export type Anchor = [number, number, number]
