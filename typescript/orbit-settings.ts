import type {Orbit} from './scene.ts';

export const orbitLimits={minimum:37,followingMinimum:8,maximum:120,pitch:1.28} as const;
type StoredOrbit=Pick<Orbit,'yaw'|'pitch'|'distance'>;
// Follow targets are transient. Save the free camera that a restored patrol
// will use, without mutating its live distance or retaining a target's focus.
export function stationOrbit(orbit:StoredOrbit|null):StoredOrbit|null{
 return orbit?{yaw:orbit.yaw,pitch:orbit.pitch,distance:Math.max(orbitLimits.minimum,orbit.distance)}:null;
}
