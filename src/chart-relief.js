import {renderMath} from './render-math-elm.js';
import {gameMath as Math} from './game-math.js';
import {rasterTile, tileSize, cacheLimit, tileKey} from './chart-tile-pixels.js';
import {startTilePrefetch} from './chart-tile-prefetch.js';

/** @typedef {{column: number, row: number, left: number, top: number}} Placement */
/** @typedef {import('./chart-tile-pixels.js').Tile} Tile */
/** @typedef {{tiles: Map<string, HTMLCanvasElement>, view: (number|undefined)[], range: string, prefetch: ReturnType<typeof startTilePrefetch>}} Relief */
/** @type {WeakMap<HTMLElement, Relief>} */
const reliefLayers = new WeakMap();

/** @param {Relief} relief @param {Tile} job */
function tile({tiles, prefetch}, job) {
  const key = tileKey(job);
  const existing = tiles.get(key);
  if (existing) return existing;

  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = tileSize;
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser cannot draw a chart tile.');
  const image = context.createImageData(tileSize, tileSize);
  const prepared = prefetch?.take(key);
  if (prepared) image.data.set(prepared);
  else rasterTile(job, image.data);
  context.putImageData(image, 0, 0);
  if (tiles.size >= cacheLimit) tiles.delete(tiles.keys().next().value);
  tiles.set(key, canvas);
  return canvas;
}

/** @param {Relief} relief @param {Placement} first @param {Placement} last @param {number} scale @param {number} [seed] */
function prefetchBorder(relief, first, last, scale, seed) {
  if (!relief.prefetch) return;
  const pending = [];
  const add = (column, row) => {
    const job = {column, row, scale, seed};
    if (!relief.tiles.has(tileKey(job))) pending.push(job);
  };
  for (let row = first.row; row <= last.row; row++) {
    add(first.column - 1, row);
    add(last.column + 1, row);
  }
  for (let column = first.column - 1; column <= last.column + 1; column++) {
    add(column, first.row - 1);
    add(column, last.row + 1);
  }
  relief.prefetch.schedule(pending);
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
    relief = {tiles: new Map(), view: [], range: '', prefetch: startTilePrefetch()};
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
    relief.prefetch?.schedule([]);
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
    const canvas = tile(relief, {column, row, scale: layout.scale, seed});
    canvas.style.left = `${(column - first.column) * tileSize}px`;
    canvas.style.top = `${(row - first.row) * tileSize}px`;
    return canvas;
  });
  layer.replaceChildren(...visible);
  relief.range = range;
  prefetchBorder(relief, first, last, layout.scale, seed);
}
