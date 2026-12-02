import {renderMath} from './render-math-elm.js';

/** @typedef {import('./replay-events.ts').ReplayEvent['kind']} Kind */
/** @typedef {{x: number, y: number, depth: number}} Point */
/** @typedef {{yaw: number, pitch: number, zoom: number}} Rotation */
/** @typedef {{focus: Point, yaw: number, pitch: number, distance: number}} Camera */
/** @type {{delay: Record<Kind, number>, labels: Record<Kind, string>, lead: number, aftermath: number}} */
export const replayMetadata = renderMath({operation: 'replayMetadata'});

/** @param {unknown} frame @param {unknown} event @param {Rotation} rotation @returns {Camera} */
export const replayCamera = (frame, event, rotation) => renderMath({operation: 'replayCamera', frame, event, rotation});

/** @typedef {{gap: number, point: Point}} Pass */
/** @typedef {{kind: 'keep', id: number, gap: number, point: Point} |
 * {kind: 'confirm', id: number, point: Point} | {kind: 'forget', id: number}} PassEdit */

/** @param {object} patrol @param {Map<number, Pass>} passes @returns {PassEdit[]} */
export const replayPasses = (patrol, passes) =>
  renderMath({operation: 'replayPasses', patrol, passes: Array.from(passes, ([id, pass]) => ({id, ...pass}))});
