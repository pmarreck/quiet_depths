import {renderMath} from './render-math-elm.js';

/** @typedef {import('./replay-events.js').ReplayEvent['kind']} Kind */
/** @typedef {{x: number, y: number, depth: number}} Point */
/** @typedef {{yaw: number, pitch: number, zoom: number}} Rotation */
/** @typedef {{focus: Point, yaw: number, pitch: number, distance: number}} Camera */
/** @type {{labels: Record<Kind, string>, trailSamples: number}} */
export const replayMetadata = renderMath({operation: 'replayMetadata'});

/** @param {unknown} frame @param {unknown} event @param {Rotation} rotation @returns {Camera} */
export const replayCamera = (frame, event, rotation) => renderMath({operation: 'replayCamera', frame, event, rotation});

/** @typedef {{gap: number, point: Point}} Pass */
/** @typedef {{kind: 'keep', id: number, gap: number, point: Point} |
 * {kind: 'confirm', id: number, point: Point} | {kind: 'forget', id: number}} PassEdit */

/** @param {object} patrol @param {Map<number, Pass>} passes @returns {PassEdit[]} */
export const replayPasses = (patrol, passes) =>
  renderMath({operation: 'replayPasses', patrol, passes: Array.from(passes, ([id, pass]) => ({id, ...pass}))});

/** @typedef {import('./replay-events.js').ReplayEvent} Event */
/** @typedef {{time: number, event: Event}} Marked */
/** @typedef {{instantReplay?: boolean, enemyReplay?: boolean}} Choices */
/** @typedef {{clearPass: number | null, pendingOrder: number[] | null, evict: number | null, frames: number[] | null}} MarkPlan */
/** @typedef {{dropHistory: number, append: number[]}} CapturePlan */

/** @param {Choices | null} latest @param {number[]} history @param {Marked[]} pending @param {Marked} incoming @returns {MarkPlan} */
export const replayMark = (latest, history, pending, incoming) =>
  renderMath({operation: 'replayMark', latest, history, pending, incoming});

/** @param {number} time @param {number[]} history @param {{time: number, last: number}[]} pending @returns {CapturePlan | null} */
export const replayCapture = (time, history, pending) =>
  renderMath({operation: 'replayCapture', time, history, pending});

/** @param {number} elapsed @param {number} time @param {boolean} ended @param {number} eventTime @param {Kind} kind @returns {boolean} */
export const replayReady = (elapsed, time, ended, eventTime, kind) =>
  renderMath({operation: 'replayReady', elapsed, time, ended, eventTime, kind});

/** @param {number} first @param {number} eventTime @returns {number} */
export const replayStart = (first, eventTime) => renderMath({operation: 'replayStart', first, eventTime});

/** @param {number} cursor @param {number} seconds @param {number} eventTime @returns {{cursor: number, running: boolean}} */
export const replayAdvance = (cursor, seconds, eventTime) => renderMath({operation: 'replayAdvance', cursor, seconds, eventTime});

/** @template T @param {T[]} frames @param {number} time
 * @returns {{picture: T, left: T, right: T, fraction: number} | {picture: T, left?: undefined}} */
export const replayPicturePlan = (frames, time) => renderMath({operation: 'replayPicture', frames, time});

/** @typedef {{x: number, y: number}} Pointer */

/** @param {Rotation} rotation @param {Pointer} prior @param {Pointer} current
 * @param {Pointer | null} anchor @returns {Rotation} */
export const replayMove = (rotation, prior, current, anchor) =>
  renderMath({operation: 'replayMove', rotation, prior, current, anchor});

/** @param {number} zoom @param {number} factor @returns {number} */
export const replayZoom = (zoom, factor) => renderMath({operation: 'replayZoom', zoom, factor});
