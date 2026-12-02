// Independent checks of the geometry formerly used by the renderer.
export const clamp = (v, a, b)=>Math.max(a, Math.min(b, v));
export const rad = (d)=>d * Math.PI / 180;
export const bearing = (a, b)=>(Math.atan2(b.x - a.x, b.y - a.y) * 180 / Math.PI + 360) % 360;
export const delta = (a, b)=>(a - b + 540) % 360 - 180;
export const distance = (a, b)=>Math.hypot(a.x - b.x, a.y - b.y);
export const separation = (a, b)=>Math.hypot(a.x - b.x, a.y - b.y, a.depth - b.depth);
export function capsuleContact(point, body, halfLength = 27.5, radius = 5, pointRadius = .7) {
    const a = rad(body.heading), sn = Math.sin(a), cs = Math.cos(a), cp = Math.cos(body.pitch || 0), sp = Math.sin(body.pitch || 0);
    const dx = point.x - body.x, dy = point.y - body.y, dz = point.depth - body.depth;
    const horizontal = dx * sn + dy * cs, forward = horizontal * cp - dz * sp, side = dx * cs - dy * sn;
    const along = forward - clamp(forward, -halfLength, halfLength), down = horizontal * sp + dz * cp;
    const length = Math.hypot(side, along, down), penetration = radius + pointRadius - length;
    if (penetration <= 0) return null;
    const local = length > 1e-8 ? {
        side: side / length,
        along: along / length,
        down: down / length
    } : {
        side: 1,
        along: 0,
        down: 0
    };
    return {
        penetration,
        nx: local.side * cs + local.along * sn * cp + local.down * sn * sp,
        ny: -local.side * sn + local.along * cs * cp + local.down * cs * sp,
        nd: -local.along * sp + local.down * cp
    };
}
