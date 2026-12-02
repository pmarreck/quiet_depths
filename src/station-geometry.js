import {renderMath} from './render-math-elm.js';

/** @typedef {{x: number, y: number}} Point */
/** @typedef {Point & {zoom: number, follow: boolean}} Chart */
/** @typedef {{yaw: number, pitch: number}} Angle */
/** @typedef {Angle & {distance: number}} Orbit */

/** @param {string} mode @param {object} facts */
const geometry = (mode, facts) => renderMath({operation:'stationGeometry',mode,...facts});

/** @type {{minimum: number, followingMinimum: number, maximum: number, pitch: number}} */
export const orbitLimits = geometry('orbitLimits', {});

/** @param {Orbit | null} orbit @returns {Orbit | null} */
export const stationOrbit = orbit => geometry('storedOrbit', {orbit});

/** @param {number} heading @returns {number} */
export const wrapHeading = heading => geometry('heading', {heading});

/** @param {number} bearing @param {number} reference @returns {number} */
export const relativeBearing = (bearing, reference) => geometry('relative', {bearing,reference});

/** @param {{heading: number, scopeAngle: number}} vessel @returns {number} */
export const scopeBearing = vessel => geometry('scopeBearing', {heading:vessel.heading,scopeAngle:vessel.scopeAngle});

/** @param {string} view @returns {number} */
export const opticalZoomLimit = view => geometry('optical', {view});

/** @param {{heading: number}} boat @returns {Orbit} */
export const initialOrbit = boat => geometry('initialOrbit', {heading:boat.heading});

/** @param {number} aspect @returns {number} */
export const orbitVerticalFov = aspect => geometry('orbitFov', {aspect});

/** @param {Angle} orbit @param {number} dx @param {number} dy */
export function orbitDrag(orbit, dx, dy) {
  Object.assign(orbit, geometry('orbitDrag', {orbit,delta:{x:dx,y:dy}}));
}

/** @param {number} heading @param {number} pitch @param {number} roll @returns {{x: number, y: number, z: number, order: 'YXZ'}} */
export const cameraEuler = (heading, pitch = 0, roll = 0) => geometry('camera', {heading,pitch,roll});

/** @param {Chart} chart @param {number} w @param {number} h @param {Point} boat @returns {{cx: number, cy: number, scale: number}} */
export const chartTransform = (chart, w, h, boat) => geometry('chartTransform', {chart,w,h,boat});

/** @param {Chart} chart @param {number} x @param {number} y @param {number} w @param {number} h @param {Point} boat @returns {Point} */
export const chartWorldAt = (chart, x, y, w, h, boat) => geometry('chartWorld', {chart,w,h,boat,point:{x,y}});

/** @param {Chart} chart @param {number} dx @param {number} dy @param {number} w @param {number} h @param {Point} boat */
export function panChart(chart, dx, dy, w, h, boat) {
  Object.assign(chart, geometry('pan', {chart,w,h,boat,delta:{x:dx,y:dy}}));
}

/** @param {Chart} chart @param {number} factor @param {number} x @param {number} y @param {number} w @param {number} h @param {Point} boat */
export function zoomChart(chart, factor, x, y, w, h, boat) {
  Object.assign(chart, geometry('zoom', {chart,w,h,boat,factor,point:{x,y}}));
}

/** @param {number} x @param {number} y @param {number} w @param {number} h @param {number} heading @returns {number | null} */
export const pointerHeading = (x, y, w, h, heading) => geometry('compass', {point:{x,y},w,h,heading});
