import {fillWakeRibbons, renderMath} from './render-math-elm.js';

/** @typedef {Parameters<typeof import('./surface-wake.js').surfaceCrossing>[0]} Boat */
/** @typedef {Parameters<typeof import('./surface-wake.js').surfaceCrossing>[1]} Sea */

const rows = renderMath({operation: 'wakeRibbons', kind: 'capacity'});

export class WakeRibbons {
  constructor(projected = false) {
    this.projected = projected;
  }

  positions = new Float32Array(rows * 6 * 3);
  foam = new Float32Array(rows * 6);
  indices = new Uint16Array(rows * 24);

  /** @param {Boat} boat @param {Sea} sea */
  update(boat, sea) {
    if (!boat.wake?.length) return 0;
    const count = fillWakeRibbons(boat, sea, this);
    if (count < 0) throw new TypeError('Invalid wake crossings');
    return count;
  }
}
