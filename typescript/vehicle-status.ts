// Mirrored geometry in elm/Sim/VehicleStatus.elm: change both; tests/sim-mechanics.test.mjs holds them equal.
import {readingsOf} from './worker-readings.ts';
import {boatPoint} from './surface-motion.ts';
import {clamp} from './mechanics.ts';
export {boatPoint, boatLocal} from './surface-motion.ts';
export {droneTetherAttachment} from './rov-flight.ts';

type Hull = {x: number; y: number; depth: number; heading: number; pitch: number; roll?: number};
type Drone = {x: number; y: number; depth: number; mode: string; mobility?: number};

export const SURFACE_DEPTH = 1;
export const isSurfaced = (s: {depth: number}) => Number.isFinite(s.depth) && s.depth <= SURFACE_DEPTH;

export const tetherAttachment = (s: Hull) => boatPoint(s, {side: 4.65, down: 2});
export function recoveryDock(s: Hull) {
  const p = boatPoint(s, {side: 6.8, down: 2.5});
  p.depth = clamp(p.depth, 2.5, 280);
  return p;
}

// Eligibility and warning text arrive with the worker snapshot.
export function droneStatus(s: Hull & {speed: number; drone: Drone}) {
  return {...readingsOf(s).drone.status};
}
