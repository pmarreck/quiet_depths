import {tileKey} from './chart-tile-pixels.js';

/** @typedef {import('./chart-tile-pixels.js').Tile} Tile */

/** @param {Worker} worker */
export function createTilePrefetch(worker) {
  /** @type {Map<string, Tile>} */
  let wanted = new Map();
  /** @type {Map<string, Uint8ClampedArray>} */
  const ready = new Map();
  let active = null, started = false, failed = false;

  function next() {
    if (!started || active !== null || failed) return;
    for (const [key, job] of wanted) {
      if (ready.has(key)) continue;
      active = key;
      worker.postMessage(job);
      break;
    }
  }

  worker.onmessage = ({data}) => {
    if (data === null) {
      started = true;
      next();
      return;
    }
    if (active !== null && wanted.has(active)) ready.set(active, data);
    active = null;
    next();
  };
  worker.onerror = event => {
    event.preventDefault();
    failed = true;
    active = null;
    wanted.clear();
    ready.clear();
    worker.terminate();
  };

  return {
    get failed() { return failed; },
    /** @param {Tile[]} tiles */
    schedule(tiles) {
      if (failed) return;
      wanted = new Map(tiles.map(tile => [tileKey(tile), tile]));
      for (const key of ready.keys()) if (!wanted.has(key)) ready.delete(key);
      next();
    },
    /** @param {string} key */
    take(key) {
      const pixels = ready.get(key);
      // Visible cells check on each frame. A miss must leave the request
      // in the queue, including a job that is already in flight.
      if (!pixels) return undefined;
      ready.delete(key);
      wanted.delete(key);
      return pixels;
    },
  };
}

export function startTilePrefetch() {
  if (typeof Worker === 'undefined') return null;
  try {
    return createTilePrefetch(new Worker(new URL('./chart-tile-worker.js', import.meta.url), {type:'module'}));
  } catch {
    return null;
  }
}
