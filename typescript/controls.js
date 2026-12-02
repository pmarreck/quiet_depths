import {electricalStatus,readingsOf} from './worker-readings.ts';
import {renderMath} from './render-math-elm.js';

export {droneCameraPitch} from './rov-flight.js';
export {wrapHeading, relativeBearing, scopeBearing, opticalZoomLimit, initialOrbit, orbitVerticalFov, orbitDrag, cameraEuler, chartTransform, chartWorldAt, panChart, zoomChart} from './station-geometry.js';

/** @typedef {import('./patrol-world.ts').World} World */
/** @typedef {{paused?: boolean, modal?: boolean, view?: string, invertRovPitch?: boolean}} Context */
/** @typedef {keyof ReturnType<typeof readingsOf>['feeds']} Feed */
/** @typedef {{accepted: boolean, boat: Partial<World>, rov: Partial<World['drone']>}} Patch */

/** @param {string} mode @param {object} facts */
const order = (mode, facts) => renderMath({operation:'helmOrders',mode,...facts});

/** @type {{rovKey: string, frameFeeds: Array<Feed>}} */
const bindings = order('bindings', {});
const frameFeeds = new Set(/** @type {string[]} */ (bindings.frameFeeds));

/** @param {{status: string}} patrol @param {Context} context @param {boolean} blackout */
const facts = (patrol, context, blackout) => ({
  status:patrol.status, paused:!!context.paused, modal:!!context.modal, view:context.view ?? null,
  invertPitch:!!context.invertRovPitch, blackout,
});

/** @param {{status: string}} patrol @param {Context} context @returns {boolean} */
export const canIssue = (patrol, context) => order('available', {context:facts(patrol,context,false)});

/** @param {World} patrol @param {string | undefined} view @returns {boolean} */
export function feedActive(patrol, view) {
  return view !== undefined && frameFeeds.has(view) && readingsOf(patrol).feeds[/** @type {Feed} */ (view)];
}

/** @param {World} patrol @param {string | undefined} view */
export const helmFor = (patrol, view) => view === bindings.rovKey ? patrol.drone : patrol;

/** @param {World} patrol @param {Context} context @param {string} mode @param {object} input */
function apply(patrol, context, mode, input) {
  /** @type {Patch} */
  const patch = order(mode, {boat:patrol,rov:patrol.drone,context:facts(patrol,context,electricalStatus(patrol).blackout),...input});
  Object.assign(patrol,patch.boat);
  Object.assign(patrol.drone,patch.rov);
  return patch.accepted;
}

/** @param {World} patrol @param {Context} context @param {string} axis @param {number} value */
export const setHelmOrder = (patrol, context, axis, value) => apply(patrol,context,'set',{axis,value});

/** @param {World} patrol @param {Context} context @param {string} action */
export function alignScope(patrol, context, action) {
  const scopeAvailable = canIssue(patrol,context) && feedActive(patrol,'scope');
  return apply(patrol,context,'align',{scopeAvailable,action});
}

/** @param {World} patrol @param {Context} context @param {number} value */
export const nudgeHelm = (patrol, context, value) => apply(patrol,context,'nudge',{value});

/** @param {World} patrol @param {Context} context @param {Set<string>} keys @param {number} dt */
export function applyHelmKeys(patrol, context, keys, dt) {
  if (keys.size) apply(patrol,context,'keys',{keys:[...keys],dt});
}

/** @param {World} patrol @param {Context} context @param {number} dx @param {number} dy */
export function steerDrone(patrol, context, dx, dy) {
  apply(patrol,context,'drag',{dx,dy});
}
