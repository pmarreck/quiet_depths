import {renderMath, floorSample} from './render-math-elm.js';
import {chartFor} from './coast.js';

/** @type {{width: number, segments: number}} */
const mesh = renderMath({operation: 'terrainGeometry', kind: 'floorConstants'});
export const FLOOR_WIDTH = mesh.width, FLOOR_SEGMENTS = mesh.segments;

/**
 * @param {number} x
 * @param {number} north
 * @param {number} [seed]
 * @returns {{height: number, slopeX: number, slopeZ: number}}
 */
export function floorSurface(x, north, seed) {
  return floorSample(chartFor(seed), x, north);
}

/** Cache the planes of the rendered triangles for repeated nearby queries. */
export function floorHeights(seed) {
  const chart = chartFor(seed), planes = new Map(), cell = FLOOR_WIDTH / FLOOR_SEGMENTS;
  const half = FLOOR_WIDTH / 2;
  return (x, north) => {
    const column = Math.floor((x + half) / cell), row = Math.floor((half - north) / cell);
    const west = column * cell - half, top = half - row * cell;
    const upper = (x - west) / cell + (top - north) / cell <= 1;
    // Swimmers probe the same triangles hundreds of times a frame.
    // Pack two signed 16-bit cell coordinates plus the diagonal into an
    // exact Number. Preserve distinct keys beyond the normal chart.
    const key = column >= -32768 && column < 32768 && row >= -32768 && row < 32768
      ? (row * 65536 + column) * 2 + Number(upper) : `${column},${row},${upper}`;
    let plane = planes.get(key);
    if (!plane) {
      if (planes.size >= 128) planes.clear();
      plane = {...floorSample(chart, x, north), x, north};
      planes.set(key, plane);
    }
    return plane.height + plane.slopeX * (x - plane.x) + plane.slopeZ * (plane.north - north);
  };
}
