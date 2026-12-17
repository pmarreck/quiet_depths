import {renderMath} from './render-math-elm.js';
import {gameMath as Math} from './game-math.js';
import {rasterTile, tileSize, cacheLimit, tileKey} from './chart-tile-pixels.js';
import {startTilePrefetch} from './chart-tile-prefetch.js';

/** @typedef {import('./chart-tile-pixels.js').Tile} Tile */
const reliefLayers = new WeakMap();

function blank() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = tileSize;
  return canvas;
}

/** @param {HTMLCanvasElement} canvas @param {Tile} job @param {Uint8ClampedArray} [pixels] */
function paint(canvas, job, pixels) {
  const context = canvas.getContext('2d');
  if (!context) throw new Error('This browser cannot draw a chart tile.');
  if (pixels) {
    context.putImageData(new ImageData(pixels, tileSize), 0, 0);
  } else {
    const image = context.createImageData(tileSize, tileSize);
    rasterTile(job, image.data);
    context.putImageData(image, 0, 0);
  }
  return canvas;
}

// Never evict tiles that are still visible, even if they were painted first.
function trim(tiles, visible, limit) {
  if (tiles.size <= limit) return;
  for (const key of tiles.keys()) {
    if (!visible.has(key)) tiles.delete(key);
    if (tiles.size <= limit) break;
  }
}

function border(first, last, scale, seed) {
  const jobs = [];
  const add = (column, row) => jobs.push({column, row, scale, seed});
  for (let row = first.row; row <= last.row; row++) {
    add(first.column - 1, row);
    add(last.column + 1, row);
  }
  for (let column = first.column - 1; column <= last.column + 1; column++) {
    add(column, first.row - 1);
    add(column, last.row + 1);
  }
  return jobs;
}

// Use the last detailed chart while zooming. Keep uncharted edges covered
// with an overview, one coarse tile for each 8 by 8 block of detailed ones.
// Only finished, exact tiles enter the main cache.
/** @param {Tile} job */
function preview(relief, job) {
  const canvas = blank();
  const context = canvas.getContext('2d');
  const {column, row, scale, seed} = job;
  const previous = relief.complete;
  const ratio = previous?.scale / scale;
  const x = column * ratio, y = row * ratio;
  const reuse = previous && seed === previous.seed && ratio >= .125 && ratio <= 2;
  if (!reuse || x < previous.first.column || y < previous.first.row ||
      x + ratio > previous.last.column + 1 || y + ratio > previous.last.row + 1) {
    const parent = {column: Math.floor(column / 8), row: Math.floor(row / 8), scale: scale / 8, seed};
    const key = tileKey(parent);
    let overview = relief.coarse.get(key);
    if (!overview) {
      overview = paint(blank(), parent);
      if (relief.coarse.size >= 24) relief.coarse.delete(relief.coarse.keys().next().value);
      relief.coarse.set(key, overview);
    }
    const span = tileSize / 8;
    context.drawImage(overview, (column - parent.column * 8) * span, (row - parent.row * 8) * span,
      span, span, 0, 0, tileSize, tileSize);
  }
  if (reuse) {
    const size = tileSize / ratio;
    for (let j = Math.floor(y); j < y + ratio; j++) {
      for (let i = Math.floor(x); i < x + ratio; i++) {
        const source = previous.tiles.get(tileKey({column:i, row:j, scale:previous.scale, seed}));
        if (source) context.drawImage(source, (i - x) * size, (j - y) * size, size, size);
      }
    }
  }
  return canvas;
}

function covers(shown, first, last, scale, seed) {
  if (!shown || shown.seed !== seed || shown.scale >= scale) return false;
  const ratio = shown.scale / scale;
  return first.column * ratio >= shown.first.column && first.row * ratio >= shown.first.row &&
    (last.column + 1) * ratio <= shown.last.column + 1 && (last.row + 1) * ratio <= shown.last.row + 1;
}

function updateRange(relief, layout, first, last, seed) {
  const {tiles, prefetch} = relief;
  const {scale} = layout;
  const hold = covers(relief.shown, first, last, scale, seed);
  const prior = relief.shown;
  const reuse = prior && prior.seed === seed && prior.scale === scale;
  // Leave shared cells at fixed offsets for the compositor. Rebase only
  // after a long drag to keep the element coordinates small.
  const anchor = reuse && Math.abs(first.column - prior.anchor.column) < 16 &&
    Math.abs(first.row - prior.anchor.row) < 16 ? prior.anchor : first;
  const ring = border(first, last, scale, seed);
  const visible = new Map(), pending = new Map();
  for (const {column, row} of layout.tiles) {
    const job = {column, row, scale, seed};
    const key = tileKey(job);
    let canvas = tiles.get(key);
    if (!canvas) {
      const pixels = prefetch?.take(key);
      if (!prefetch || prefetch.failed || pixels) {
        canvas = paint(blank(), job, pixels);
        tiles.set(key, canvas);
      } else {
        canvas = hold ? blank() : (relief.shown?.tiles.get(key) ?? preview(relief, job));
        pending.set(key, job);
      }
    }
    if (anchor !== prior?.anchor || canvas !== prior.tiles.get(key)) {
      canvas.style.left = `${(column - anchor.column) * tileSize}px`;
      canvas.style.top = `${(row - anchor.row) * tileSize}px`;
    }
    visible.set(key, canvas);
  }
  const limit = Math.max(cacheLimit, visible.size + ring.length);
  trim(tiles, visible, limit);
  relief.target = {first, last, anchor, scale, seed, tiles: visible, pending, limit, hold};
  if (prefetch) {
    const dx = first.column + last.column, dy = first.row + last.row;
    const distance = p => (2 * p.column - dx) ** 2 + (2 * p.row - dy) ** 2;
    const centerFirst = [...pending.values()].sort((a,b) => distance(a) - distance(b));
    prefetch.schedule(centerFirst.concat(ring.filter(job => !tiles.has(tileKey(job)))));
  }
}

// Refine in place, including when the camera has stopped. Stale worker
// replies cannot paint a different position, zoom level or patrol seed.
function refine(relief) {
  const {target, tiles, prefetch} = relief;
  if (!target || target === relief.complete) return;
  for (const [key, job] of target.pending) {
    const pixels = prefetch.take(key);
    if (!pixels && !prefetch.failed) continue;
    tiles.set(key, paint(target.tiles.get(key), job, pixels));
    target.pending.delete(key);
  }
  trim(tiles, target.tiles, target.limit);
  if (!target.pending.size) relief.complete = target;
}

// The compositor can zoom an existing chart immediately. Switch to the
// more detailed level only when its replacement fully covers the view.
function present(layer, relief, changed) {
  refine(relief);
  const target = relief.target;
  if (!target) return;
  if (relief.shown !== target && (!target.hold || !target.pending.size)) {
    const prior = relief.shown;
    if (prior && prior.anchor === target.anchor && relief.prefetch) {
      for (const [key, canvas] of prior.tiles) {
        if (!target.tiles.has(key)) canvas.remove();
      }
      for (const [key, canvas] of target.tiles) {
        if (!prior.tiles.has(key)) layer.append(canvas);
      }
    } else {
      layer.replaceChildren(...target.tiles.values());
    }
    relief.shown = target;
    changed = true;
  }
  if (!changed) return;
  const {anchor, scale:sampled} = relief.shown;
  const [, , cx, cy, scale] = relief.view;
  const ratio = scale / sampled;
  const extent = tileSize * ratio;
  layer.style.transform = `translate(${cx + anchor.column * extent}px, ${cy + anchor.row * extent}px) scale(${ratio})`;
  // Changing the seam overlap relayouts every canvas. During a wheel burst
  // scale the existing overlap with the rest of the layer, then settle it.
  if (!relief.deferred && relief.shown === target && ratio !== relief.ratio) {
    layer.style.setProperty('--chart-tile-extent', `${tileSize + 0.25 / ratio}px`);
    relief.ratio = ratio;
  }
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
    relief = {tiles: new Map(), coarse: new Map(), view: [], prefetch: startTilePrefetch()};
    reliefLayers.set(layer, relief);
  }
  const changed = !view.every((value, index) => value === relief.view[index]);
  if (scale !== relief.view[4]) relief.zoomFrames = 0;
  else relief.zoomFrames++;
  if (!changed && !relief.deferred) return present(layer, relief, false);
  relief.view = view;
  // Wheel bursts often cross several levels before the next chart can
  // finish. If the displayed tiles cover the whole window, move them now
  // and build only the level where the wheel settles.
  const shown = relief.shown;
  if (relief.prefetch && !relief.prefetch.failed && shown && shown.seed === seed &&
      scale > shown.scale && relief.zoomFrames < 5) {
    const size = tileSize * scale / shown.scale;
    if (cx + shown.first.column * size <= 0 && cy + shown.first.row * size <= 0 &&
        cx + (shown.last.column + 1) * size >= width && cy + (shown.last.row + 1) * size >= height) {
      if (relief.target !== shown) {
        relief.prefetch.schedule([]);
        relief.target = shown;
        relief.range = null;
      }
      relief.deferred = true;
      return present(layer, relief, changed);
    }
  }
  relief.deferred = false;
  const layout = renderMath({
    operation: 'chartTile', kind: 'layout', width, height, cx, cy, scale, logScale: Math.log2(scale),
  });
  const first = layout.tiles[0], last = layout.tiles.at(-1);
  if (!first) {
    layer.replaceChildren();
    relief.prefetch?.schedule([]);
    relief.range = relief.target = relief.shown = relief.complete = null;
    return;
  }
  const range = [seed, layout.scale, first.column, first.row, last.column, last.row].join('/');
  if (range !== relief.range) {
    updateRange(relief, layout, first, last, seed);
    relief.range = range;
  }
  present(layer, relief, true);
}
