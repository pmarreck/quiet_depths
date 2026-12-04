import {chartFor} from './coast.js';
import {renderMath, chartGrid, chartPixel} from './render-math-elm.js';
import {gameMath as Math} from './game-math.js';

/** @type {{tileSize: number, cacheLimit: number}} */
const {tileSize, cacheLimit} = renderMath({operation: 'chartTile', kind: 'constants'});

/** @typedef {{column: number, row: number, left: number, top: number}} Placement */
/** @typedef {{tiles: Map<string, HTMLCanvasElement>, view: (number|undefined)[], range: string}} Relief */
/** @type {WeakMap<HTMLElement, Relief>} */
const reliefLayers = new WeakMap();

/** @param {Relief['tiles']} tiles @param {number} column @param {number} row @param {number} scale @param {number} [seed] */
function tile(tiles, column, row, scale, seed) {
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
 * @param {HTMLElement} layer
 * @param {number} width
 * @param {number} height
 * @param {number} cx
 * @param {number} cy
 * @param {number} scale
 * @param {number} [seed]
 */
export function chartRelief(layer, width, height, cx, cy, scale, seed) {
  const view = [width, height, cx, cy, scale, seed];
  let relief = reliefLayers.get(layer);
  if (!relief) {
    relief = {tiles: new Map(), view: [], range: ''};
    reliefLayers.set(layer, relief);
  }
  if (view.every((value, index) => value === relief.view[index])) return;
  relief.view = view;

  /** @type {{scale: number, extent: number, tiles: Placement[]}} */
  const layout = renderMath({
    operation: 'chartTile', kind: 'layout', width, height, cx, cy, scale, logScale: Math.log2(scale),
  });
  const first = layout.tiles[0];
  if (!first) {
    layer.replaceChildren();
    relief.range = '';
    return;
  }
  const last = layout.tiles.at(-1);
  const ratio = scale / layout.scale;
  // The compositor moves the cached terrain, while the tactical canvas redraws
  // only the grid and marks. Anchor the layer at its first tile to keep its size bounded.
  layer.style.transform = `translate(${first.left}px, ${first.top}px) scale(${ratio})`;
  layer.style.setProperty('--chart-tile-extent', `${layout.extent / ratio}px`);

  const range = [seed, layout.scale, first.column, first.row, last.column, last.row].join('/');
  if (range === relief.range) return;
  const visible = layout.tiles.map(({column, row}) => {
    const canvas = tile(relief.tiles, column, row, layout.scale, seed);
    canvas.style.left = `${(column - first.column) * tileSize}px`;
    canvas.style.top = `${(row - first.row) * tileSize}px`;
    return canvas;
  });
  layer.replaceChildren(...visible);
  relief.range = range;
}
