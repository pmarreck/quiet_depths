import {rasterTile, tileSize} from './chart-tile-pixels.js';

self.onmessage = ({data}) => {
  const pixels = new Uint8ClampedArray(tileSize * tileSize * 4);
  rasterTile(data, pixels);
  self.postMessage(pixels, [pixels.buffer]);
};

// CoreMath loads asynchronously before the worker can accept tile requests.
self.postMessage(null);
