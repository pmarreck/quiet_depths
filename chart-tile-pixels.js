import {chartFor} from './coast.js';
import {chartGrid, fillChartPixels, renderMath} from './render-math-elm.js';

/** @type {{tileSize:number, cacheLimit:number}} */
export const {tileSize, cacheLimit} = renderMath({operation: 'chartTile', kind: 'constants'});

/** @typedef {{column:number, row:number, scale:number, seed:number|undefined}} Tile */

/** @param {Tile} tile */
export const tileKey = ({column, row, scale, seed}) => [seed, column, row, scale].join('/');

/** @param {Tile} tile @param {Uint8ClampedArray} pixels */
export function rasterTile({column, row, scale, seed}, pixels) {
  const grid = new Float32Array(chartGrid(chartFor(seed), column, row, scale));
  fillChartPixels(grid, pixels);
}
