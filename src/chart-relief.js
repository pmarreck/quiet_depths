import {chartFor} from './coast.js';
import {renderMath, chartGrid, chartPixel} from './render-math-elm.js';
import {gameMath as Math} from './game-math.js';

/** @typedef {{column: number, row: number, left: number, top: number}} Placement */
/** @type {{tileSize: number, cacheLimit: number}} */
const {tileSize, cacheLimit} = renderMath({operation: 'chartTile', kind: 'constants'});

/** @type {Map<string, HTMLCanvasElement>} */
const tiles = new Map();

/** @param {number} column @param {number} row @param {number} scale @param {number} [seed] */
function tile(column, row, scale, seed) {
  const key = [seed, column, row, scale].join('/');
  const existing = tiles.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = tileSize;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser cannot draw a chart tile.');
  const image = context.createImageData(tileSize, tileSize);
  const pixels = new DataView(image.data.buffer, image.data.byteOffset, image.data.byteLength);
  const grid = new Float32Array(chartGrid(chartFor(seed), column, row, scale));
  const get = index => grid[index];
  for (let y = 0; y < tileSize; y++) {
    for (let x = 0; x < tileSize; x++) {
      pixels.setUint32(4 * (y * tileSize + x), chartPixel(get, x, y), true);
    }
  }
  context.putImageData(image, 0, 0);
  if (tiles.size >= cacheLimit) tiles.delete(tiles.keys().next().value);
  tiles.set(key, canvas);
  return canvas;
}

/**
 * @param {CanvasRenderingContext2D} context
 * @param {number} width
 * @param {number} height
 * @param {number} cx
 * @param {number} cy
 * @param {number} scale
 * @param {number} [seed]
 */
export function chartRelief(context, width, height, cx, cy, scale, seed) {
  /** @type {{scale: number, extent: number, tiles: Placement[]}} */
  const layout = renderMath({
    operation: 'chartTile', kind: 'layout', width, height, cx, cy, scale, logScale: Math.log2(scale),
  });
  for (const place of layout.tiles) {
    const canvas = tile(place.column, place.row, layout.scale, seed);
    context.drawImage(canvas, place.left, place.top, layout.extent, layout.extent);
  }
}
