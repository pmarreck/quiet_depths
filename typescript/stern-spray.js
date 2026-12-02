import {SUB_DESIGN} from './page-catalog.js';
import {advanceSternParticles, emptySternParticles, renderMath} from './render-math-elm.js';
import {boatPoint, surfaceHeight} from './surface-motion.js';

/** @typedef {Parameters<typeof import('./surface-motion.js').surfaceMotion>[0]} Hull */
/** @typedef {Parameters<typeof import('./surface-motion.js').surfaceMotion>[1]} Sea */

const capacity = renderMath({operation: 'sternParticles', kind: 'capacity'});

export class SternSpray {
  capacity = capacity;
  positions = new Float32Array(this.capacity * 3);
  opacity = new Float32Array(this.capacity);
  widths = new Float32Array(this.capacity);
  #state = emptySternParticles;
  /** @type {object | undefined} */
  #patrol;

  /** @param {object} patrol @param {number} time @param {Hull} pose @param {number} rpm @param {Sea} sea */
  update(patrol, time, pose, rpm, sea) {
    const {heading, pitch} = pose;
    const hub = boatPoint(pose, {forward: -SUB_DESIGN.propellerZ});
    const surface = (x, y, born) => surfaceHeight(x, y, born, sea);
    const result = advanceSternParticles(surface, patrol !== this.#patrol, {time, hub, heading, pitch, rpm}, this.#state, this);
    if (result.b === -1) throw new TypeError('Invalid stern spray frame');
    this.#state = result.a;
    this.#patrol = patrol;
    return result.b;
  }
}
