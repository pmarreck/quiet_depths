import {printSonarWreck, renderMath} from './render-math-elm.js';

/** @typedef {{x: number, z: number, width: number, height: number, cell: number, heightStep: number, data: Uint8Array}} Plate */
/** @typedef {Record<'wreck' | 'sub' | 'merchant' | 'escort' | 'fishing' | 'carrier', Plate>} WreckPlates */
/** @typedef {{plate: Plate, along: number, across: number, sin: number, cos: number}} WreckEcho */
/** @typedef {{width: number, height: number, rows: number, near: number, range: number, bands: {center: number, half: number}[]}} Strip */

/** @type {Record<'survey' | 'detail', Strip>} */
export const strips = renderMath({operation: 'sonarStrip', kind: 'layouts'});

/** @param {Uint8Array} line @param {Strip} strip @param {WreckEcho} echo @param {number} altitude */
export function printWreck(line, strip, echo, altitude) {
  printSonarWreck(line, strip.bands, echo, altitude);
}
