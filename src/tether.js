import {renderMath, tetherDeployed, tetherPath} from './render-math-elm.js';
import {droneTetherAttachment} from './rov-flight.js';
import {boatSurfacePose, environmentAt} from './environment.js';

/** @typedef {{x: number, y: number, depth: number}} Point */
/** @typedef {Point & {heading: number, pitch: number, roll?: number}} Pose */
/** @typedef {Point & {mode: string, heading: number, verticalSpeed: number, nosePitch: number | null, parted?: {line: Point[]}}} Drone */
/** @typedef {Pose & {time: number, speed: number, drone: Drone, environment?: import('./environment.js').EnvironmentConfig, wavePhase?: number}} Patrol */

/** @param {Pose} pose @returns {Point} */
export const tetherAttachment = pose => renderMath({operation: 'tetherAttachment', pose});

/** @param {Patrol} s @param {number} time @param {number} count @param {Pose} [pose] @returns {Point[]} */
export function tetherPoints(s, time = s.time, count = 48, pose) {
  if (s.drone.mode === 'lost' && s.drone.parted) {
    return [droneTetherAttachment(s.drone), ...s.drone.parted.line];
  }
  if (!tetherDeployed(s.drone.mode)) return [];
  const environment = environmentAt(s);
  const a = tetherAttachment(pose ?? boatSurfacePose(s, environment, time));
  const b = droneTetherAttachment(s.drone);
  if (count >= 2 ** 32) throw new RangeError('Invalid array length');
  return tetherPath({a, b, time, count, waveScale: environment.waveScale});
}
