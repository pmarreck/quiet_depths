import {renderMath} from './render-math-elm.js';
export {contactAffiliation as affiliation} from './contact-display-cache.js';

/** @typedef {{x: number, y: number, altitude: number}} Position */
/** @typedef {{id: number, underwater: boolean, from: Position, to: Position, source: string,
 * target: string, launched: number, arrives: number, damage: number, warning?: boolean}} Volley */
/** @typedef {{battle?: {volleys: Volley[]}, convoy?: {shot: Volley | null}, traffic?: {volleys: Volley[]}} TrafficShots */
/** @typedef {{x: number, y: number, label: string, radius: number}} Area */
/** @typedef {{areas: Area[], volleys: Volley[], round: number, next: number}} Battle */
/** @typedef {{id: number, x: number, y: number, depth: number, time: number, age: number,
 * heading: number, pitch: number, speed: number}} ShotPose */

/** @param {TrafficShots} patrol @returns {Volley[]} */
export const activeVolleys = patrol => renderMath({operation: 'activeVolleys', patrol});

/** @param {Volley} volley @param {number} time @returns {ShotPose} */
export const fleetShotPose = (volley, time) => renderMath({operation: 'fleetShotPose', volley, time});
