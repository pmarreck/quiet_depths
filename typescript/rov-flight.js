import {renderMath} from './render-math-elm.js';

/** @typedef {{x: number, y: number, depth: number}} Point */
/** @typedef {Point & {heading: number, verticalSpeed: number, nosePitch: number | null}} RovPose */
/** @typedef {{nosePitch: number | null, verticalSpeed: number, targetDepth: number, depth: number}} PitchOrder */

/** @type {{maxNosePitch: number, cableGland: {side: number, down: number, forward: number}}} */
const model = renderMath({operation: 'rovModel'});
export const {maxNosePitch, cableGland} = model;

/** @param {number} verticalSpeed @param {number | null} nosePitch @returns {number} */
export function droneCameraPitch(verticalSpeed, nosePitch = null) {
  return renderMath({operation: 'rovPitch', verticalSpeed, nosePitch});
}

/** @param {RovPose} drone @returns {Point} */
export const droneTetherAttachment = drone => renderMath({operation: 'rovAttachment', drone});

/** @param {PitchOrder} drone @param {number} degrees @param {boolean} inverted */
export function changeNosePitch(drone, degrees, inverted = false) {
  const order = renderMath({operation: 'rovOrderPitch', drone, degrees, inverted});
  drone.nosePitch = order.nosePitch;
  drone.targetDepth = order.targetDepth;
}
