// Independent renderer calculations retained from the pre-port implementation.
import { SUB_DESIGN } from '../src/page-catalog.js';
export const periscopeDepth = 15;
export const WAVE_COMPONENTS = [
    {
        kx: .023,
        ky: 0,
        omega: .85,
        amplitude: 1.1
    },
    {
        kx: 0,
        ky: .038,
        omega: 1.1,
        amplitude: .65
    },
    {
        kx: .065,
        ky: .065,
        omega: -1.3,
        amplitude: .24
    },
    {
        kx: .14,
        ky: .06,
        omega: 1.8,
        amplitude: .3
    },
    {
        kx: 0,
        ky: .31,
        omega: -2.3,
        amplitude: .11
    }
];
export function wavePhaseAt(time, sea) {
    return sea.wavePhase === undefined ? time * sea.waveSpeed : sea.wavePhase + (time - (sea.sampledAt ?? time)) * sea.waveSpeed;
}
export function surfaceHeight(x, y, time, sea, rough = false) {
    const phase = wavePhaseAt(time, sea);
    let sum = 0;
    for (const w of WAVE_COMPONENTS) sum += w.amplitude * Math.sin(x * w.kx + y * w.ky + phase * w.omega);
    const packet = rough ? swellPacket(x, y, phase, sea.waveScale) : 0;
    return packet === 0 ? sea.waveScale * sum : sea.waveScale * sum + packet;
}
export function surfaceMotion(boat, sea, time, rough = false) {
    const hullRadius = SUB_DESIGN.hullRadius;
    const { x, y, heading } = boat;
    const response = Math.max(0, 1 - Math.max(0, boat.depth) / periscopeDepth) ** 2;
    if (!response) return {
        x,
        y,
        heading,
        depth: boat.depth,
        pitch: boat.pitch,
        roll: 0
    };
    const angle = heading * Math.PI / 180, east = Math.sin(angle), north = Math.cos(angle);
    const arm = 23, phase = wavePhaseAt(time, sea);
    let heave = 0, pitchSlope = 0, rollSlope = 0;
    for (const w of WAVE_COMPONENTS){
        const at = x * w.kx + y * w.ky + phase * w.omega;
        const forward = w.kx * east + w.ky * north, starboard = w.kx * north - w.ky * east;
        const lag = 1.25 * w.omega * sea.waveSpeed, scale = w.amplitude * sea.waveScale / (1 + lag * lag);
        const sin = Math.sin(at), cos = Math.cos(at);
        const height = scale * (sin - lag * cos), slope = scale * (cos + lag * sin);
        heave += height * (1 + Math.cos(forward * arm)) / 2;
        pitchSlope += slope * Math.sin(forward * arm) / arm;
        rollSlope += slope * Math.sin(starboard * hullRadius) / hullRadius;
    }
    if (rough) {
        const lagged = phase - .82 * sea.waveSpeed;
        const sample = (dx, dy) => swellPacket(x + dx, y + dy, lagged, sea.waveScale);
        const f = sample(east * arm, north * arm), a = sample(-east * arm, -north * arm);
        const s = sample(north * hullRadius, -east * hullRadius), p = sample(-north * hullRadius, east * hullRadius);
        heave += .48 * ((2 * sample(0, 0) + f + a + s + p) / 6);
        pitchSlope += .48 * ((f - a) / (2 * arm));
        rollSlope += .48 * ((s - p) / (2 * hullRadius));
    }
    return {
        x,
        y,
        heading,
        depth: boat.depth + response * (hullRadius / 2 - heave),
        pitch: boat.pitch + response * Math.atan(pitchSlope),
        roll: response * .45 * Math.atan(rollSlope)
    };
}
function swellPacket(x, y, phase, scale) {
    if (scale <= 1.8) return 0;
    const cellOffset = (value, step) => value - Math.floor(value / step + .5) * step;
    const along = cellOffset(x + phase * 4.4 - 700, 2480);
    const across = cellOffset(y - 420, 1840);
    if (Math.abs(along) >= 104 || Math.abs(across) >= 154) return 0;
    const weight = t => t * t * (3 - 2 * t);
    return (4.4 * Math.min(1, (scale - 1.8) / 1.4))
        * weight(1 - Math.abs(along) / 104)
        * weight(1 - Math.abs(across) / 154)
        * Math.sin(along * .125 + phase * .55);
}
export function boatPoint(boat, offset) {
    const { side = 0, forward = 0, down = 0 } = offset;
    const angle = boat.heading * Math.PI / 180, sn = Math.sin(angle), cs = Math.cos(angle);
    const cp = Math.cos(boat.pitch || 0), sp = Math.sin(boat.pitch || 0);
    const cr = Math.cos(boat.roll || 0), sr = Math.sin(boat.roll || 0);
    const right = side * cr + down * sr, below = down * cr - side * sr, ahead = forward * cp + below * sp;
    return {
        x: boat.x + right * cs + ahead * sn,
        y: boat.y - right * sn + ahead * cs,
        depth: boat.depth - forward * sp + below * cp
    };
}
export function boatLocal(boat, at) {
    const angle = boat.heading * Math.PI / 180, sn = Math.sin(angle), cs = Math.cos(angle);
    const cp = Math.cos(boat.pitch || 0), sp = Math.sin(boat.pitch || 0);
    const cr = Math.cos(boat.roll || 0), sr = Math.sin(boat.roll || 0);
    const dx = at.x - boat.x, dy = at.y - boat.y, dz = at.depth - boat.depth;
    const ahead = dx * sn + dy * cs, right = dx * cs - dy * sn, below = ahead * sp + dz * cp;
    return {
        side: right * cr - below * sr,
        forward: ahead * cp - dz * sp,
        down: below * cr + right * sr
    };
}
export function hash01(seed, n = 0) {
    let x = seed + Math.imul(n + 1, 0x9e3779b9) | 0;
    x = Math.imul(x ^ x >>> 16, 0x21f0aaad);
    x = Math.imul(x ^ x >>> 15, 0x735a2d97);
    return ((x ^ x >>> 15) >>> 0) / 4294967296;
}
