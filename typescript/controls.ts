import {scopeBearing,wrapHeading} from './station-geometry.js';
import {electricalStatus,readingsOf} from './worker-readings.ts';
import {clamp} from './mechanics.ts';
import type {World} from './patrol-world.ts';
import {changeNosePitch} from './rov-flight.js';
export {droneCameraPitch} from './rov-flight.js';

type Context = {paused?: boolean; modal?: boolean; view?: string; invertRovPitch?: boolean};
export {wrapHeading,relativeBearing,scopeBearing,opticalZoomLimit,initialOrbit,orbitVerticalFov,orbitDrag,cameraEuler,chartTransform,chartWorldAt,panChart,zoomChart} from './station-geometry.js';
export const canIssue = (s: {status: string}, context: Context) => s.status === 'patrol' && !context.paused && !context.modal;
// Feed eligibility arrives with the worker snapshot.
export function feedActive(s: World, view: string | undefined): boolean {
  switch (view) {
    case 'orbit': case 'scope': case 'tower': case 'gun': case 'drone': return readingsOf(s).feeds[view];
    default: return false;
  }
}
export const helmFor = (s: World, view: string | undefined) => view === 'drone' ? s.drone : s;

export function setHelmOrder(s: World, context: Context, axis: string, value: number): boolean {
  if (!canIssue(s, context) || electricalStatus(s).blackout || !Number.isFinite(value)) return false;
  const drone = context.view === 'drone', v = helmFor(s, context.view);
  if (drone && s.drone.mode !== 'remote') return false;
  switch (axis) {
    case 'heading': v.targetHeading = wrapHeading(value); if (!drone) { s.route = null; s.scopeSteerBearing = null; } break;
    case 'depth': v.targetDepth = clamp(value, 0, 280); if (drone) s.drone.nosePitch = null; break;
    case 'speed': v.targetSpeed = clamp(value, drone ? -3 : -4, drone ? 10 : 17); if (!drone && v.targetSpeed > 3) s.silent = false; break;
    default: return false;
  }
  return true;
}

export function alignScope(s: World, context: Context, mode: string): boolean {
  if (!canIssue(s, context) || !feedActive(s, 'scope')) return false;
  if (mode === 'center') { s.scopeAngle = 0; s.scopeSteerBearing = null; return true; }
  if (electricalStatus(s).blackout) return false;
  if (mode === 'helm-to-scope') { s.scopeSteerBearing = scopeBearing(s); s.targetHeading = s.scopeSteerBearing; s.route = null; return true; }
  return false;
}

export function nudgeHelm(s: World, context: Context, degrees: number): boolean {
  return setHelmOrder(s, context, 'heading', helmFor(s, context.view).targetHeading + degrees);
}

export function applyHelmKeys(s: World, context: Context, keys: Set<string>, dt: number): void {
  if (!canIssue(s, context) || electricalStatus(s).blackout) return;
  const drone = context.view === 'drone', v = helmFor(s, context.view);
  if (drone) {
    const d = s.drone;
    if (d.mode !== 'remote') return;
    if (keys.has('rovStop')) { d.targetSpeed = 0; d.targetHeading = d.heading; d.targetDepth = d.depth; return; }
    const pitch = Number(keys.has('rovPitchUp')) - Number(keys.has('rovPitchDown'));
    if (pitch) changeNosePitch(d, pitch * 30 * dt, context.invertRovPitch);
  }
  const speed = Number(keys.has(drone ? 'rovFaster' : 'KeyW')) - Number(keys.has(drone ? 'rovSlower' : 'KeyS'));
  const turn = Number(keys.has('KeyD') || drone && keys.has('rovRight')) - Number(keys.has('KeyA') || drone && keys.has('rovLeft'));
  const depth = Number(keys.has('KeyC')) - Number(keys.has('Space'));
  // Orders change at a real-time rate. Time compression accelerates the vehicle,
  // not the keyboard. The simulation alone advances actual controls.
  if (speed) setHelmOrder(s, context, 'speed', v.targetSpeed + speed * 2 * dt);
  if (turn) nudgeHelm(s, context, turn * 20 * dt);
  if (depth) setHelmOrder(s, context, 'depth', v.targetDepth + depth * 12 * dt);
}

export function steerDrone(s: World, context: Context, dx: number, dy: number): void {
  if (context.view !== 'drone' || !canIssue(s, context) || electricalStatus(s).blackout || s.drone.mode !== 'remote') return;
  const d = s.drone;
  if (dx) setHelmOrder(s, context, 'heading', d.targetHeading + dx * .4);
  if (dy) changeNosePitch(d, -dy * .25, context.invertRovPitch);
}
