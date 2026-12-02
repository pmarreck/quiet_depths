import {renderMath, chartContext, chartDepth as depth} from './render-math-elm.js';

/** @typedef {{x: number, y: number}} Point */
/** @typedef {Point & {length: number, width: number, height: number, heading: number}} Outcrop */

// A chart handle belongs to the linked Elm instance. Keep a bounded cache
// because the Canvas, sonar and terrain mesh repeatedly sample one seed.
const historicChart = chartContext(false, 0);
/** @type {Map<number, unknown>} */
const charts = new Map();

/** @param {number} [seed] */
export function chartFor(seed) {
  if (seed === undefined) return historicChart;
  let chart = charts.get(seed);
  if (chart === undefined) {
    chart = chartContext(true, seed);
    if (charts.size === 8) charts.delete(charts.keys().next().value);
    charts.set(seed, chart);
  }
  return chart;
}

/** @param {number} x @param {number} y @param {number} [seed] @returns {number} */
export function chartDepth(x, y, seed) {
  return depth(chartFor(seed), x, y);
}

/** @param {Point} site @param {number} seed @returns {Outcrop[]} */
export function shelfOutcrops(site, seed) {
  return renderMath({operation: 'terrainGeometry', kind: 'outcrops', site, seed});
}
