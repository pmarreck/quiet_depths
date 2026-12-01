// Mirrored geometry in elm/Sim/Mechanics.elm: change both; tests/sim-mechanics.test.mjs holds them equal.
// Simulation coordinates: x east, y north, depth down. SI units except knots/degrees.
type Point = {x: number; y: number};
type Point3 = Point & {depth: number};

export const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));
export const rad = (d: number) => d * Math.PI / 180;
export const bearing = (a: Point, b: Point) => (Math.atan2(b.x - a.x, b.y - a.y) * 180 / Math.PI + 360) % 360;
export const delta = (a: number, b: number) => ((a - b + 540) % 360) - 180;
export const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export const separation = (a: Point3, b: Point3) => Math.hypot(a.x - b.x, a.y - b.y, a.depth - b.depth);

// The saved log entry remains part of the World contract.
export interface LogEntry {t: number; text: string; kind: string}

export {chartDepth as bottom} from './coast.ts';

// Signed distance to a capsule, using the same centerline and radius as its mesh.
export function capsuleContact(point: Point3, body: Point3 & {heading: number; pitch?: number}, halfLength = 27.5, radius = 5, pointRadius = .7) {
  const a = rad(body.heading), sn = Math.sin(a), cs = Math.cos(a), cp = Math.cos(body.pitch || 0), sp = Math.sin(body.pitch || 0);
  const dx = point.x - body.x, dy = point.y - body.y, dz = point.depth - body.depth;
  const horizontal = dx * sn + dy * cs, forward = horizontal * cp - dz * sp, side = dx * cs - dy * sn;
  const along = forward - clamp(forward, -halfLength, halfLength), down = horizontal * sp + dz * cp;
  const length = Math.hypot(side, along, down), penetration = radius + pointRadius - length;
  if (penetration <= 0) return null;
  const local = length > 1e-8 ? {side: side / length, along: along / length, down: down / length} : {side: 1, along: 0, down: 0};
  return {penetration, nx: local.side * cs + local.along * sn * cp + local.down * sn * sp,
    ny: -local.side * sn + local.along * cs * cp + local.down * cs * sp, nd: -local.along * sp + local.down * cp};
}
